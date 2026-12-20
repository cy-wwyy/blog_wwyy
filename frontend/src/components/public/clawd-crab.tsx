"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * A tiny pixel crab (Clawd-inspired) that lives on horizontal lines of the page:
 * - picks an unobstructed horizontal border line in the viewport
 * - rises from behind it, walks along it, performs little actions, then sinks back
 * - eyes follow the pointer; nearby pointer movement makes it wave or scurry away
 * - clicking it makes it hop / celebrate with confetti
 * Mounted once in the public layout so both themes share it.
 */

type Edge = "top" | "bottom";
type Facing = 1 | -1;

interface CandidateLine {
  el: Element;
  edge: Edge;
  border: number;
  y: number;
  left: number;
  right: number;
}

interface Visit {
  el: Element;
  edge: Edge;
  border: number;
  fromOffset: number;
  toOffset: number;
  x: number;
  facing: Facing;
  lineY: number;
  lineLeft: number;
  lineRight: number;
  liftPx: number;
  liftFrom: number;
  liftTo: number;
  liftStart: number;
  liftDur: number;
  actionsLeft: number;
  lastAction: string | null;
  action: Action | null;
  nextActionAt: number;
  topBound: number;
}

type ActionName =
  | "walk"
  | "crabWalk"
  | "run"
  | "lookAround"
  | "wave"
  | "hop"
  | "excited"
  | "sign"
  | "dance"
  | "think"
  | "laptop"
  | "read"
  | "dizzy";

interface Action {
  name: ActionName;
  start: number;
  duration: number;
  moveTo?: number;
  speed?: number;
  reaction?: boolean;
  endAfter?: boolean;
  nextName?: ActionName;
  nextDuration?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const ACTION_DURATIONS: Record<ActionName, number> = {
  walk: 0,
  crabWalk: 0,
  run: 0,
  lookAround: 1700,
  wave: 1050,
  hop: 650,
  excited: 1500,
  sign: 2700,
  dance: 2100,
  think: 1700,
  laptop: 3000,
  read: 2900,
  dizzy: 1350,
};

const ACTION_WEIGHTS: Array<[ActionName, number]> = [
  ["walk", 3.2],
  ["crabWalk", 2.2],
  ["lookAround", 2.4],
  ["wave", 1.5],
  ["hop", 1.1],
  ["excited", 0.8],
  ["sign", 1.6],
  ["dance", 1.0],
  ["think", 1.0],
  ["laptop", 1.1],
  ["read", 1.0],
];

const PALETTE = {
  dark: "#141413",
  orange: "#d97757",
  orangeDark: "#be684d",
  cream: "#f7efe3",
  paper: "#fbf1dc",
  blue: "#3b82f6",
  blueLight: "#dbeafe",
  yellow: "#f6c343",
  pink: "#ec4899",
  green: "#22c55e",
  white: "#ffffff",
};

const CONFETTI_COLORS = [
  PALETTE.pink,
  PALETTE.blue,
  PALETTE.yellow,
  PALETTE.orange,
  PALETTE.green,
];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function parseColor(value: string): { r: number; g: number; b: number; a: number } | null {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  if (parts.length < 3 || parts.some((part) => Number.isNaN(part))) return null;
  return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
}

function colorDistance(a: string, b: string): number {
  const left = parseColor(a);
  const right = parseColor(b);
  if (!left || !right) return 999;
  return Math.hypot(left.r - right.r, left.g - right.g, left.b - right.b);
}

function weightedAction(exclude: string | null): ActionName {
  const options = ACTION_WEIGHTS.filter(([name]) => name !== exclude);
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [name, weight] of options) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return options[options.length - 1][0];
}

function isFixedOrSticky(el: Element): boolean {
  let current: Element | null = el;
  while (current && current !== document.body) {
    const position = window.getComputedStyle(current).position;
    if (position === "fixed" || position === "sticky") return true;
    current = current.parentElement;
  }
  return false;
}

function isHidden(el: Element): boolean {
  const style = window.getComputedStyle(el);
  return (
    style.visibility === "hidden" ||
    style.display === "none" ||
    style.opacity === "0"
  );
}

class ClawdCrabEngine {
  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private signEl: HTMLDivElement;
  private off: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private signText: string;
  private dpr = 1;
  private scale = 2;
  private raf = 0;
  private running = false;
  private destroyed = false;
  private lastTime = 0;
  private nextAppearAt = 0;
  private status: "idle" | "rising" | "active" | "sinking" = "idle";
  private visit: Visit | null = null;
  private confetti: Particle[] = [];
  private pointer = { x: -9999, y: -9999, movedAt: 0, active: false };
  private eyesDir = { x: 0, y: 0, closed: false };
  private blinkUntil = 0;
  private nextBlinkAt = 0;
  private reaction: "wave" | "flee" | "poke" | null = null;
  private calmUntil = 0;
  private chases: number[] = [];

  constructor(signText: string) {
    this.signText = signText.trim() || "Clawd";
    this.root = document.createElement("div");
    this.root.className = "clawd-crab-root";
    this.root.setAttribute("aria-hidden", "true");
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    this.signEl = document.createElement("div");
    this.signEl.className = "clawd-crab__sign";
    this.signEl.textContent = this.signText;
    this.root.appendChild(this.canvas);
    this.root.appendChild(this.signEl);
    this.off = document.createElement("canvas");
    this.off.width = 32;
    this.off.height = 24;
    this.offCtx = this.off.getContext("2d") as CanvasRenderingContext2D;
    document.body.appendChild(this.root);
    this.setupCanvas();
  }

  start() {
    if (this.running) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.running = true;
    this.lastTime = performance.now();
    this.nextAppearAt = this.lastTime + rand(1400, 3200);
    this.root.classList.add("is-hidden");
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerdown", this.onPointerDown, { passive: true });
    window.addEventListener("resize", this.onResize);
    this.raf = requestAnimationFrame(this.tick);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("resize", this.onResize);
    this.root.remove();
  }

  private setupCanvas() {
    this.dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.scale = width <= 640 ? 1.5 : 2;
  }

  private onResize = () => {
    this.setupCanvas();
    if (this.visit) this.abortVisit(performance.now());
  };

  private onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.pointer.movedAt = performance.now();
    this.pointer.active = true;
  };

  private onPointerDown = (event: PointerEvent) => {
    const visit = this.visit;
    if (!visit || this.status !== "active" || visit.liftPx > 2) return;
    const s = this.scale;
    const centerX = visit.x;
    const top = visit.lineY - 21 * s;
    const bottom = visit.lineY + 3;
    const left = centerX - 16 * s;
    const right = centerX + 16 * s;
    const px = event.clientX;
    const py = event.clientY;
    if (px >= left - 6 && px <= right + 6 && py >= top - 6 && py <= bottom + 6) {
      this.reaction = "poke";
    }
  };

  private topObstruction(): number {
    let bottom = 0;
    const candidates = new Set<Element>();
    for (const child of Array.from(document.body.children)) candidates.add(child);
    document
      .querySelectorAll(".site-header, .hm-navbar, .hm-mobile-menu, header, nav")
      .forEach((el) => candidates.add(el));
    for (const el of candidates) {
      if (el === this.root || el === document.body || el === document.documentElement) {
        continue;
      }
      const style = window.getComputedStyle(el);
      if (style.position !== "fixed" && style.position !== "sticky") continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= 1 && rect.width > window.innerWidth / 2) {
        bottom = Math.max(bottom, rect.bottom);
      }
    }
    return bottom;
  }

  private pageBackground(): string {
    const host =
      document.querySelector(".theme-harmony") ??
      document.querySelector(".theme-flavor") ??
      document.body;
    return window.getComputedStyle(host).backgroundColor;
  }

  private collectLines(top: number, bottom: number): CandidateLine[] {
    const background = this.pageBackground();
    const lines: CandidateLine[] = [];
    const all = document.body.getElementsByTagName("*");
    for (const el of Array.from(all)) {
      if (this.root.contains(el)) continue;
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.bottom < top || rect.top > bottom) continue;
      if (rect.height === 0 && tag !== "HR") continue;
      if (isHidden(el)) continue;
      const style = window.getComputedStyle(el);
      if (style.position === "fixed" || style.position === "sticky") continue;

      const isSurface = tag === "IMG" || tag === "PRE" || tag === "VIDEO";
      if (isSurface) {
        if (isFixedOrSticky(el)) continue;
        if (rect.width >= 140) {
          const topY = rect.top;
          const bottomY = rect.bottom;
          if (topY >= top && topY <= bottom) {
            lines.push({
              el,
              edge: "top",
              border: 0,
              y: topY,
              left: rect.left,
              right: rect.right,
            });
          }
          if (bottomY >= top && bottomY <= bottom) {
            lines.push({
              el,
              edge: "bottom",
              border: 0,
              y: bottomY,
              left: rect.left,
              right: rect.right,
            });
          }
        }
        continue;
      }

      const checkEdge = (edge: Edge) => {
        const borderWidth =
          edge === "top"
            ? parseFloat(style.borderTopWidth) || 0
            : parseFloat(style.borderBottomWidth) || 0;
        if (borderWidth <= 0) return;
        const borderStyle = edge === "top" ? style.borderTopStyle : style.borderBottomStyle;
        if (!borderStyle || borderStyle === "none" || borderStyle === "hidden") return;
        const color = edge === "top" ? style.borderTopColor : style.borderBottomColor;
        const parsed = parseColor(color);
        if (parsed && parsed.a < 0.05) return;
        if (colorDistance(color, background) <= 6) return;
        const y = edge === "top" ? rect.top : rect.bottom - borderWidth;
        if (y < top || y > bottom) return;
        if (isFixedOrSticky(el)) return;
        lines.push({
          el,
          edge,
          border: borderWidth,
          y,
          left: rect.left,
          right: rect.right,
        });
      };

      if (tag === "HR") {
        checkEdge("top");
        checkEdge("bottom");
      } else {
        checkEdge("top");
        checkEdge("bottom");
      }
    }
    return lines;
  }

  private collectObstacles(): Rect[] {
    const obstacles: Rect[] = [];
    const root = this.root;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || root.contains(parent)) return NodeFilter.FILTER_REJECT;
        if (parent.closest("script, style, noscript")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const range = document.createRange();
    let visited = 0;
    let node = walker.nextNode();
    while (node && visited < 1500) {
      const parent = node.parentElement;
      if (parent) {
        const style = window.getComputedStyle(parent);
        if (style.visibility !== "hidden" && style.display !== "none") {
          range.selectNodeContents(node);
          for (const rect of Array.from(range.getClientRects())) {
            if (
              rect.width > 0 &&
              rect.height > 0 &&
              rect.bottom > 0 &&
              rect.top < window.innerHeight
            ) {
              obstacles.push({
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
              });
            }
          }
        }
      }
      visited += 1;
      node = walker.nextNode();
    }
    const elements = document.querySelectorAll(
      "video, canvas, iframe, input, textarea, select, button"
    );
    for (const el of Array.from(elements)) {
      if (root.contains(el)) continue;
      if (isHidden(el)) continue;
      const rect = el.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight
      ) {
        obstacles.push({
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        });
      }
    }
    return obstacles;
  }

  private freeSegments(
    line: CandidateLine,
    obstacles: Rect[],
    crabHeight: number
  ): Array<{ from: number; to: number }> {
    const pad = 8;
    const bandTop = line.y - crabHeight - 6;
    const leftBound = Math.max(line.left + pad, 8);
    const rightBound = Math.min(line.right - pad, window.innerWidth - 8);
    if (rightBound - leftBound < 80) return [];
    const blocked: Array<[number, number]> = [];
    for (const obstacle of obstacles) {
      if (obstacle.bottom <= bandTop || obstacle.top >= line.y - 1) continue;
      if (obstacle.right <= leftBound || obstacle.left >= rightBound) continue;
      blocked.push([
        Math.max(leftBound, obstacle.left - 8),
        Math.min(rightBound, obstacle.right + 8),
      ]);
    }
    blocked.sort((a, b) => a[0] - b[0]);
    const free: Array<{ from: number; to: number }> = [];
    let cursor = leftBound;
    for (const [start, end] of blocked) {
      if (start > cursor) free.push({ from: cursor, to: start });
      cursor = Math.max(cursor, end);
    }
    if (cursor < rightBound) free.push({ from: cursor, to: rightBound });
    return free.filter((segment) => segment.to - segment.from >= 92);
  }

  private pickSpot(): { line: CandidateLine; from: number; to: number } | null {
    const topLimit = this.topObstruction() + 21 * this.scale + 16;
    const bottomLimit = window.innerHeight - 10;
    if (bottomLimit - topLimit < 80) return null;
    const lines = this.collectLines(topLimit, bottomLimit);
    if (lines.length === 0) return null;
    const obstacles = this.collectObstacles();
    const crabHeight = 21 * this.scale;

    // Shuffle a copy and try a handful of lines to find one with unobstructed room.
    const shuffled = [...lines].sort(() => Math.random() - 0.5);
    const options: Array<{
      line: CandidateLine;
      from: number;
      to: number;
      weight: number;
    }> = [];
    for (const line of shuffled.slice(0, 18)) {
      const segments = this.freeSegments(line, obstacles, crabHeight);
      for (const segment of segments) {
        options.push({
          line,
          from: segment.from,
          to: segment.to,
          weight: segment.to - segment.from,
        });
      }
      if (options.length >= 4) break;
    }
    if (options.length === 0) return null;
    const total = options.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * total;
    for (const option of options) {
      roll -= option.weight;
      if (roll <= 0) return option;
    }
    return options[options.length - 1];
  }

  private spawnConfetti(count: number, x: number, y: number) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(-Math.PI, 0);
      const speed = rand(70, 190);
      this.confetti.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        maxLife: rand(0.7, 1.3),
        color: pick(CONFETTI_COLORS),
        size: randInt(2, 3),
      });
    }
  }

  private startVisit(now: number) {
    const spot = this.pickSpot();
    if (!spot) {
      this.nextAppearAt = now + 1200;
      return;
    }
    const depth = 23 * this.scale;
    const rect = spot.line.el.getBoundingClientRect();
    const visit: Visit = {
      el: spot.line.el,
      edge: spot.line.edge,
      border: spot.line.border,
      fromOffset: spot.from - rect.left,
      toOffset: spot.to - rect.left,
      x: rand(spot.from + 20, Math.max(spot.from + 21, spot.to - 20)),
      facing: Math.random() < 0.5 ? 1 : -1,
      lineY: spot.line.y,
      lineLeft: spot.from,
      lineRight: spot.to,
      liftPx: depth,
      liftFrom: depth,
      liftTo: 0,
      liftStart: now,
      liftDur: 420,
      actionsLeft: randInt(3, 6),
      lastAction: null,
      action: null,
      nextActionAt: now + 420,
      topBound: this.topObstruction(),
    };
    this.visit = visit;
    this.status = "rising";
    this.reaction = null;
    this.root.classList.remove("is-hidden");
  }

  private abortVisit(now: number) {
    this.visit = null;
    this.status = "idle";
    this.reaction = null;
    this.signEl.classList.remove("is-visible");
    this.root.classList.add("is-hidden");
    this.nextAppearAt = now + rand(1500, 3000);
  }

  private startSink(now: number) {
    const visit = this.visit;
    if (!visit) return;
    this.status = "sinking";
    visit.liftFrom = visit.liftPx;
    visit.liftTo = 23 * this.scale;
    visit.liftStart = now;
    visit.liftDur = 340;
    visit.action = null;
    this.signEl.classList.remove("is-visible");
  }

  private startAction(now: number, name: ActionName, extra: Partial<Action> = {}) {
    const visit = this.visit;
    if (!visit) return;
    visit.action = {
      name,
      start: now,
      duration: extra.duration ?? ACTION_DURATIONS[name],
      moveTo: extra.moveTo,
      speed: extra.speed,
      reaction: extra.reaction,
      endAfter: extra.endAfter,
      nextName: extra.nextName,
      nextDuration: extra.nextDuration,
    };
    visit.lastAction = name;
    if (name === "excited" || name === "dance") {
      this.spawnConfetti(name === "excited" ? 18 : 8, visit.x, visit.lineY - 22 * this.scale);
    }
  }

  private finishAction(now: number) {
    const visit = this.visit;
    if (!visit) return;
    const action = visit.action;
    visit.action = null;
    this.signEl.classList.remove("is-visible");
    if (action?.nextName) {
      this.startAction(now, action.nextName, { duration: action.nextDuration });
      return;
    }
    if (action?.endAfter) {
      this.startSink(now);
      return;
    }
    if (visit.actionsLeft <= 0) {
      if (action?.name !== "wave" && !action?.reaction && Math.random() < 0.35) {
        this.startAction(now, "wave", { endAfter: true });
      } else {
        this.startSink(now);
      }
      return;
    }
    visit.nextActionAt = now + rand(280, 780);
  }

  private chooseAndRun(now: number, visit: Visit) {
    const name = weightedAction(visit.lastAction);
    const margin = 22 * this.scale;
    const minX = visit.lineLeft + margin;
    const maxX = visit.lineRight - margin;
    if (name === "walk" || name === "crabWalk") {
      const roomLeft = visit.x - minX;
      const roomRight = maxX - visit.x;
      if (roomLeft < 55 && roomRight < 55) {
        this.startAction(now, "lookAround");
        return;
      }
      let target = visit.x;
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const candidate = rand(minX, maxX);
        if (Math.abs(candidate - visit.x) > 55) {
          target = candidate;
          break;
        }
      }
      if (Math.abs(target - visit.x) <= 55) {
        this.startAction(now, "lookAround");
        return;
      }
      this.startAction(now, name, {
        moveTo: target,
        speed: 42,
        duration: 0,
      });
      return;
    }
    this.startAction(now, name);
  }

  private runReaction(now: number, kind: "wave" | "flee" | "poke") {
    const visit = this.visit;
    if (!visit || this.status !== "active") return;
    const s = this.scale;
    this.calmUntil = now + 2500;
    const centerX = visit.x;
    const pointerLeft = this.pointer.x < centerX;
    if (kind === "wave") {
      visit.facing = pointerLeft ? -1 : 1;
      this.startAction(now, "wave", { reaction: true, duration: 1050 });
      return;
    }
    if (kind === "flee") {
      const away: Facing = pointerLeft ? 1 : -1;
      const margin = 18 * s;
      const target = clamp(
        visit.x + away * rand(45, 85),
        visit.lineLeft + margin,
        visit.lineRight - margin
      );
      const room = Math.abs(target - visit.x);
      if (room > 22) {
        this.chases = this.chases.filter((time) => now - time < 12000).concat(now);
        if (this.chases.length >= 3) {
          this.chases = [];
          this.startAction(now, "run", {
            moveTo: target,
            speed: 140,
            duration: 0,
            reaction: true,
            nextName: "dizzy",
            nextDuration: 1350,
          });
        } else {
          this.startAction(now, "run", {
            moveTo: target,
            speed: 140,
            duration: 0,
            reaction: true,
          });
        }
      } else {
        visit.facing = away;
        this.startAction(now, "wave", { reaction: true });
      }
      return;
    }
    // poke
    const choices: ActionName[] = ["hop", "excited", "dance"];
    const choice = pick(choices);
    this.startAction(now, choice, { reaction: true });
  }

  private updateVisitLine(visit: Visit): boolean {
    const rect = visit.el.getBoundingClientRect();
    if (rect.width <= 0) return false;
    const y = visit.edge === "top" ? rect.top : rect.bottom - visit.border;
    if (y < visit.topBound - 4 || y > window.innerHeight + 8) return false;
    visit.lineY = y;
    const left = rect.left + visit.fromOffset;
    const right = rect.left + visit.toOffset;
    if (right - left < 30) return false;
    visit.lineLeft = left;
    visit.lineRight = right;
    visit.x = clamp(visit.x, left + 4, right - 4);
    return true;
  }

  private update(now: number, dt: number) {
    // Confetti physics
    if (this.confetti.length > 0) {
      for (const particle of this.confetti) {
        particle.life += dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 280 * dt;
        particle.vx *= 0.99;
      }
      this.confetti = this.confetti.filter(
        (particle) => particle.life < particle.maxLife
      );
    }

    const visit = this.visit;
    if (visit) {
      if (!this.updateVisitLine(visit)) {
        this.abortVisit(now);
      }
    }

    if (this.status === "idle") {
      if (now >= this.nextAppearAt && !document.hidden) {
        this.startVisit(now);
      }
      return;
    }

    if (!visit) return;

    // Pointer-driven eyes and reactions
    const s = this.scale;
    const centerX = visit.x;
    const centerY = visit.lineY - 14 * s;
    const dx = this.pointer.x - centerX;
    const dy = this.pointer.y - centerY;
    const distance = Math.hypot(dx, dy);
    if (this.pointer.active && distance < 420) {
      this.eyesDir.x = dx > 24 ? 1 : dx < -24 ? -1 : 0;
      this.eyesDir.y = dy < -34 ? -1 : dy > 40 ? 1 : 0;
    } else {
      this.eyesDir.x = 0;
      this.eyesDir.y = 0;
    }
    if (now >= this.nextBlinkAt) {
      this.blinkUntil = now + 130;
      this.nextBlinkAt = now + rand(2200, 4800);
    }
    if (
      this.status === "active" &&
      visit.liftPx <= 2 &&
      !this.reaction &&
      now >= this.calmUntil &&
      this.pointer.active &&
      distance < 90 &&
      now - this.pointer.movedAt < 320
    ) {
      this.reaction = Math.random() < 0.5 ? "wave" : "flee";
    }

    if (this.status === "rising") {
      const progress = clamp((now - visit.liftStart) / visit.liftDur, 0, 1);
      visit.liftPx =
        visit.liftFrom + (visit.liftTo - visit.liftFrom) * easeOutCubic(progress);
      if (progress >= 1) {
        visit.liftPx = 0;
        this.status = "active";
        visit.nextActionAt = now + rand(320, 700);
        if (Math.random() < 0.4) this.startAction(now, "hop");
      }
      return;
    }

    if (this.status === "sinking") {
      const progress = clamp((now - visit.liftStart) / visit.liftDur, 0, 1);
      visit.liftPx =
        visit.liftFrom + (visit.liftTo - visit.liftFrom) * progress;
      if (progress >= 1) {
        visit.liftPx = visit.liftTo;
        this.visit = null;
        this.status = "idle";
        this.reaction = null;
        this.root.classList.add("is-hidden");
        this.nextAppearAt = now + rand(6500, 11500);
      }
      return;
    }

    // active
    if (this.reaction) {
      const reaction = this.reaction;
      this.reaction = null;
      if (!visit.action?.reaction) {
        visit.action = null;
        this.runReaction(now, reaction);
        return;
      }
    }

    const action = visit.action;
    if (!action) {
      if (now >= visit.nextActionAt) {
        if (visit.actionsLeft <= 0) {
          this.startSink(now);
          return;
        }
        visit.actionsLeft -= 1;
        this.chooseAndRun(now, visit);
      }
      return;
    }

    // active action progress
    if (action.moveTo !== undefined) {
      const speed = action.speed ?? 42;
      const direction = action.moveTo > visit.x ? 1 : -1;
      visit.facing = direction;
      const step = speed * dt;
      const remaining = Math.abs(action.moveTo - visit.x);
      if (remaining <= step) {
        visit.x = action.moveTo;
        this.finishAction(now);
      } else {
        visit.x += direction * step;
      }
    } else if (now >= action.start + action.duration) {
      this.finishAction(now);
    }
  }

  private drawPixelGrid(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string
  ) {
    this.offCtx.fillStyle = color;
    this.offCtx.fillRect(x, y, w, h);
  }

  private drawCrabSprite(now: number) {
    const ctx = this.offCtx;
    ctx.clearRect(0, 0, 32, 24);
    const visit = this.visit;
    const action = visit?.action;
    const actionName = action?.name ?? null;
    const progress = action
      ? clamp((now - action.start) / Math.max(action.duration, 1), 0, 1)
      : 0;

    // Determine pose
    let bodyDy = 0;
    let legPhase = 0;
    let leftArm: "down" | "up" | "out" = "down";
    let rightArm: "down" | "up" | "out" = "down";
    let armWave = 0;
    let happy = false;
    let lookOverride: { x: number; y: number } | null = null;
    let prop: "laptop" | "read" | "think" | null = null;
    let eyesX = false;

    if (actionName === "walk") {
      legPhase = Math.sin(now / 70) > 0 ? 1 : -1;
      bodyDy = legPhase > 0 ? 0 : -1;
    } else if (actionName === "crabWalk") {
      legPhase = Math.sin(now / 55) > 0 ? 1 : -1;
      bodyDy = Math.sin(now / 110) > 0 ? 0 : -1;
      leftArm = "out";
      rightArm = "out";
    } else if (actionName === "run") {
      legPhase = Math.sin(now / 45) > 0 ? 1 : -1;
      bodyDy = legPhase > 0 ? 0 : -1;
    } else if (actionName === "wave") {
      rightArm = "up";
      armWave = Math.round(Math.sin(now / 105));
      happy = true;
    } else if (actionName === "hop") {
      bodyDy = 0;
      happy = true;
    } else if (actionName === "excited") {
      happy = true;
      leftArm = "up";
      rightArm = "up";
    } else if (actionName === "sign") {
      leftArm = "up";
      rightArm = "up";
      happy = true;
    } else if (actionName === "dance") {
      leftArm = Math.sin(now / 150) > 0 ? "up" : "down";
      rightArm = Math.sin(now / 150) > 0 ? "down" : "up";
      bodyDy = Math.sin(now / 150) > 0 ? 0 : -1;
      happy = true;
    } else if (actionName === "think") {
      lookOverride = { x: 0, y: -1 };
      prop = "think";
    } else if (actionName === "laptop") {
      lookOverride = { x: 0, y: 1 };
      prop = "laptop";
    } else if (actionName === "read") {
      lookOverride = { x: 0, y: 1 };
      prop = "read";
    } else if (actionName === "lookAround") {
      if (progress < 0.33) lookOverride = { x: -1, y: 0 };
      else if (progress < 0.66) lookOverride = { x: 1, y: 0 };
      else lookOverride = { x: 0, y: 0 };
    } else if (actionName === "dizzy") {
      eyesX = true;
    }

    const bodyTop = 8 + bodyDy;
    const feetBaseline = 21;
    const bodyLeft = 9;
    const bodyWidth = 14;
    const bodyHeight = 10;

    // Legs
    const legXs = [10, 13, 17, 20];
    for (let i = 0; i < legXs.length; i += 1) {
      const lifted =
        legPhase !== 0 && ((i % 2 === 0 && legPhase > 0) || (i % 2 === 1 && legPhase < 0));
      const legY = 18 + bodyDy + (lifted ? -1 : 0);
      const legH = feetBaseline - legY - (lifted ? 1 : 0);
      this.drawPixelGrid(legXs[i], legY, 2, Math.max(legH, 1), PALETTE.orange);
      this.drawPixelGrid(
        legXs[i],
        legY + Math.max(legH, 1) - 1,
        2,
        1,
        PALETTE.orangeDark
      );
    }

    // Arms (behind body edges)
    const armY = bodyTop + 2;
    if (leftArm === "up") {
      this.drawPixelGrid(7, bodyTop - 6, 2, 8, PALETTE.orange);
      this.drawPixelGrid(6, bodyTop - 7, 2, 2, PALETTE.orangeDark);
    } else if (leftArm === "out") {
      this.drawPixelGrid(5, armY, 4, 2, PALETTE.orange);
    } else {
      this.drawPixelGrid(7, armY, 2, 5, PALETTE.orange);
    }
    if (rightArm === "up") {
      const waveShift = actionName === "wave" ? armWave : 0;
      this.drawPixelGrid(23, bodyTop - 6 - Math.max(waveShift, -1), 2, 8, PALETTE.orange);
      this.drawPixelGrid(
        24,
        bodyTop - 7 - Math.max(waveShift, -1),
        2,
        2,
        PALETTE.orangeDark
      );
    } else if (rightArm === "out") {
      this.drawPixelGrid(23, armY, 4, 2, PALETTE.orange);
    } else {
      this.drawPixelGrid(23, armY, 2, 5, PALETTE.orange);
    }

    // Body (rounded pixel corners)
    this.drawPixelGrid(bodyLeft + 1, bodyTop - 1, bodyWidth - 2, 1, PALETTE.orange);
    this.drawPixelGrid(bodyLeft, bodyTop, bodyWidth, bodyHeight, PALETTE.orange);
    this.drawPixelGrid(
      bodyLeft + 1,
      bodyTop + bodyHeight - 1,
      bodyWidth - 2,
      1,
      PALETTE.orangeDark
    );

    // Eyes
    const eyeBaseY = bodyTop + 3;
    const eyeXs = [bodyLeft + 3, bodyLeft + 10];
    const look = lookOverride ?? this.eyesDir;
    const mirrored = visit?.facing === -1;
    const localLookX = mirrored ? -look.x : look.x;
    const blinking = now < this.blinkUntil;

    for (const eyeX of eyeXs) {
      if (eyesX) {
        this.drawPixelGrid(eyeX, eyeBaseY, 1, 1, PALETTE.dark);
        this.drawPixelGrid(eyeX + 1, eyeBaseY + 1, 1, 1, PALETTE.dark);
        this.drawPixelGrid(eyeX + 1, eyeBaseY, 1, 1, PALETTE.dark);
        this.drawPixelGrid(eyeX, eyeBaseY + 1, 1, 1, PALETTE.dark);
      } else if (blinking || happy) {
        this.drawPixelGrid(eyeX, eyeBaseY + 1, 2, 1, PALETTE.dark);
      } else {
        this.drawPixelGrid(
          eyeX + localLookX,
          eyeBaseY + look.y,
          2,
          2,
          PALETTE.dark
        );
      }
    }

    if (prop === "laptop") {
      this.drawPixelGrid(4, bodyTop + 4, 24, 8, PALETTE.dark);
      this.drawPixelGrid(6, bodyTop + 5, 20, 5, PALETTE.blueLight);
      const lineOffset = Math.floor(now / 320) % 3;
      for (let line = 0; line < 3; line += 1) {
        const width = 6 + ((line + lineOffset) % 3) * 4;
        this.drawPixelGrid(8, bodyTop + 6 + line, width, 1, PALETTE.blue);
      }
      this.drawPixelGrid(3, feetBaseline - 1, 26, 1, PALETTE.dark);
    } else if (prop === "read") {
      this.drawPixelGrid(5, bodyTop + 4, 11, 8, PALETTE.paper);
      this.drawPixelGrid(16, bodyTop + 4, 11, 8, PALETTE.paper);
      this.drawPixelGrid(5, bodyTop + 4, 22, 1, PALETTE.dark);
      this.drawPixelGrid(5, bodyTop + 11, 11, 1, PALETTE.dark);
      this.drawPixelGrid(16, bodyTop + 11, 11, 1, PALETTE.dark);
      this.drawPixelGrid(15, bodyTop + 4, 1, 8, PALETTE.dark);
      this.drawPixelGrid(16, bodyTop + 4, 1, 8, PALETTE.dark);
      const flip = Math.floor(now / 900) % 2;
      this.drawPixelGrid(7, bodyTop + 6, 7, 1, flip ? PALETTE.orangeDark : PALETTE.dark);
      this.drawPixelGrid(7, bodyTop + 8, 5, 1, PALETTE.orangeDark);
      this.drawPixelGrid(18, bodyTop + 6, 7, 1, flip ? PALETTE.dark : PALETTE.orangeDark);
      this.drawPixelGrid(18, bodyTop + 8, 5, 1, PALETTE.orangeDark);
    } else if (prop === "think") {
      const start = action?.start ?? now;
      const stage = Math.floor((now - start) / 380) % 3;
      this.drawPixelGrid(25, bodyTop - 5, 2, 2, PALETTE.cream);
      this.drawPixelGrid(27, bodyTop - 8, 2, 2, PALETTE.cream);
      this.drawPixelGrid(29, bodyTop - 12, 2, 2, stage === 2 ? PALETTE.yellow : PALETTE.cream);
    }
  }

  private render(now: number) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    if (this.confetti.length > 0) {
      for (const particle of this.confetti) {
        ctx.globalAlpha = Math.max(0, 1 - particle.life / particle.maxLife);
        ctx.fillStyle = particle.color;
        ctx.fillRect(
          Math.round(particle.x),
          Math.round(particle.y),
          particle.size,
          particle.size
        );
      }
      ctx.globalAlpha = 1;
    }

    const visit = this.visit;
    if (!visit) return;

    this.drawCrabSprite(now);

    const action = visit.action;
    const actionName = action?.name ?? null;
    const progress = action
      ? clamp((now - action.start) / Math.max(action.duration, 1), 0, 1)
      : 0;

    let jumpLocal = 0;
    if (actionName === "hop") {
      jumpLocal = Math.sin(Math.PI * progress) * 7;
    } else if (actionName === "excited") {
      jumpLocal = Math.abs(Math.sin(Math.PI * progress * 3)) * 5;
    } else if (actionName === "dance") {
      jumpLocal = Math.abs(Math.sin(Math.PI * progress * 4)) * 1.5;
    }

    const s = this.scale;
    const lineY = visit.lineY;
    const lift = visit.liftPx;
    let wobbleX = 0;
    if (actionName === "dizzy") {
      wobbleX = Math.sin(now / 45) * 3 * s;
    }
    const destTop = lineY - 21 * s + lift - jumpLocal * s;
    const centerX = visit.x + wobbleX;

    ctx.save();
    if (lift > 0) {
      ctx.beginPath();
      ctx.rect(0, 0, window.innerWidth, lineY);
      ctx.clip();
    }
    ctx.imageSmoothingEnabled = false;
    ctx.translate(centerX, destTop);
    if (visit.facing === -1) ctx.scale(-1, 1);
    ctx.drawImage(this.off, 0, 0, 32, 24, -16 * s, 0, 32 * s, 24 * s);
    ctx.restore();

    // Dizzy stars
    if (actionName === "dizzy") {
      ctx.fillStyle = PALETTE.yellow;
      for (let i = 0; i < 3; i += 1) {
        const angle = now / 180 + (i * Math.PI * 2) / 3;
        const sx = centerX + Math.cos(angle) * 14 * s;
        const sy = lineY - 25 * s + Math.sin(angle) * 4 * s;
        ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
      }
    }

    // Sign board
    const showSign = actionName === "sign" && progress > 0.08 && progress < 0.94;
    if (showSign) {
      const signWidth = this.signEl.offsetWidth || 60;
      const left = clamp(centerX, signWidth / 2 + 8, window.innerWidth - signWidth / 2 - 8);
      this.signEl.style.left = `${left}px`;
      this.signEl.style.top = `${lineY - 29 * s - 2}px`;
      this.signEl.classList.add("is-visible");
    } else {
      this.signEl.classList.remove("is-visible");
    }
  }

  private tick = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0);
    this.lastTime = now;
    if (!document.hidden) this.update(now, dt);
    this.render(now);
    this.raf = requestAnimationFrame(this.tick);
  };
}

export function ClawdCrab({ sign }: { sign: string }) {
  const pathname = usePathname();

  useEffect(() => {
    const engine = new ClawdCrabEngine(sign);
    engine.start();
    return () => engine.destroy();
  }, [sign, pathname]);

  return null;
}
