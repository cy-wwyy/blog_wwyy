"use client";

import type { MDXEditorMethods } from "@mdxeditor/editor";
import { useEffect, useRef, useState, type RefObject } from "react";

import {
  extractRichTextContext,
  getCaretOverlay,
  type RichGhostState,
} from "@/lib/copilot-rich";
import {
  COPILOT_DEBOUNCE_MS,
  requestCopilotCompletion,
} from "@/lib/copilot";

/**
 * Inline Copilot completion for the MDXEditor rich-text DOM: debounces after
 * typing, renders ghost text at the caret, accepts with Tab, dismisses with
 * Esc and triggers immediately with Alt+\.
 */
export function useRichCopilot({
  containerRef,
  mdxRef,
  copilotReady,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  mdxRef: RefObject<MDXEditorMethods | null>;
  copilotReady: boolean;
}) {
  const copilotReadyRef = useRef(false);
  const richGhostRef = useRef<RichGhostState | null>(null);
  const [richGhost, setRichGhost] = useState<RichGhostState | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  useEffect(() => {
    copilotReadyRef.current = copilotReady;
    if (copilotReady) return;
    const frame = window.requestAnimationFrame(() => {
      richGhostRef.current = null;
      setRichGhost(null);
      setCopilotLoading(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [copilotReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let timer: number | null = null;
    let controller: AbortController | null = null;
    let seq = 0;
    let composing = false;

    const setGhost = (next: RichGhostState | null) => {
      richGhostRef.current = next;
      setRichGhost(next);
    };

    const cancel = (hideGhost: boolean) => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      seq += 1;
      const active = controller;
      controller = null;
      if (active) {
        active.abort();
        setCopilotLoading(false);
      }
      if (hideGhost) setGhost(null);
    };

    const richTarget = (target: EventTarget | null): HTMLElement | null => {
      const element =
        target instanceof Element
          ? target
          : target instanceof Node
            ? target.parentElement
            : null;
      return element?.closest<HTMLElement>(".admin-mdx-content") ?? null;
    };

    const getRichContext = (): { root: HTMLElement; range: Range } | null => {
      const root = container.querySelector<HTMLElement>(
        ".admin-mdx-content[contenteditable='true']"
      );
      if (!root) return null;
      const active = document.activeElement;
      if (!(active === root || (active instanceof Node && root.contains(active)))) {
        return null;
      }
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      if (!range.collapsed || !root.contains(range.startContainer)) return null;
      return { root, range };
    };

    const schedule = () => {
      cancel(true);
      if (!copilotReadyRef.current || composing) return;
      timer = window.setTimeout(() => {
        timer = null;
        void request();
      }, COPILOT_DEBOUNCE_MS);
    };

    const request = async () => {
      if (!copilotReadyRef.current || composing) return;
      const current = getRichContext();
      if (!current) return;
      const { prefix, suffix } = extractRichTextContext(
        current.root,
        current.range
      );
      const trimmedPrefix = prefix.slice(-4000);
      const trimmedSuffix = suffix.slice(0, 1000);
      if (!trimmedPrefix.trim() && !trimmedSuffix.trim()) return;
      if (trimmedPrefix.trim().length < 2) return;
      const overlay = getCaretOverlay(current.root, current.range);
      const mySeq = ++seq;
      const localController = new AbortController();
      controller = localController;
      setCopilotLoading(true);
      try {
        const suggestion = await requestCopilotCompletion(
          trimmedPrefix,
          trimmedSuffix,
          localController.signal
        );
        if (mySeq !== seq || localController.signal.aborted) return;
        if (!suggestion.trim() || !copilotReadyRef.current || composing) return;
        if (!getRichContext()) return;
        setGhost({ suggestion, ...overlay });
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          // Keep Copilot failures silent so typing is never interrupted.
        }
      } finally {
        if (controller === localController) {
          controller = null;
          setCopilotLoading(false);
        }
      }
    };

    const accept = () => {
      const ghost = richGhostRef.current;
      if (!ghost) return;
      const suggestion = ghost.suggestion;
      cancel(true);
      mdxRef.current?.insertMarkdown(suggestion);
      schedule();
    };

    const onInput = (event: Event) => {
      if (!richTarget(event.target)) return;
      if (composing || (event as InputEvent).isComposing) return;
      if (!getRichContext()) {
        cancel(true);
        return;
      }
      schedule();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!richTarget(event.target)) return;
      if (event.isComposing || event.keyCode === 229) return;
      if (event.altKey && (event.key === "\\" || event.code === "Backslash")) {
        event.preventDefault();
        event.stopPropagation();
        cancel(true);
        if (copilotReadyRef.current) void request();
        return;
      }
      if (event.key === "Tab" && richGhostRef.current) {
        event.preventDefault();
        event.stopPropagation();
        accept();
        return;
      }
      if (event.key === "Escape" && richGhostRef.current) {
        event.preventDefault();
        event.stopPropagation();
        cancel(true);
        return;
      }
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
          "PageUp",
          "PageDown",
        ].includes(event.key)
      ) {
        cancel(true);
      }
    };

    const onMouseUp = (event: MouseEvent) => {
      if (richTarget(event.target)) cancel(true);
    };

    const onCompositionStart = (event: CompositionEvent) => {
      if (!richTarget(event.target)) return;
      composing = true;
      cancel(true);
    };

    const onCompositionEnd = (event: CompositionEvent) => {
      if (!richTarget(event.target)) return;
      composing = false;
      if (getRichContext()) schedule();
    };

    const onFocusOut = (event: FocusEvent) => {
      const target = richTarget(event.target);
      if (!target) return;
      const related = event.relatedTarget;
      if (!(related instanceof Node && target.contains(related))) {
        cancel(true);
      }
    };

    const onViewportChange = () => {
      if (richGhostRef.current) cancel(true);
    };

    container.addEventListener("input", onInput, true);
    container.addEventListener("keydown", onKeyDown, true);
    container.addEventListener("mouseup", onMouseUp, true);
    container.addEventListener("compositionstart", onCompositionStart, true);
    container.addEventListener("compositionend", onCompositionEnd, true);
    container.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      cancel(false);
      container.removeEventListener("input", onInput, true);
      container.removeEventListener("keydown", onKeyDown, true);
      container.removeEventListener("mouseup", onMouseUp, true);
      container.removeEventListener("compositionstart", onCompositionStart, true);
      container.removeEventListener("compositionend", onCompositionEnd, true);
      container.removeEventListener("focusout", onFocusOut, true);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [containerRef, mdxRef]);

  return { richGhost, copilotLoading, setCopilotLoading, copilotReadyRef };
}
