"use client";

import { useEffect, useRef } from "react";

const BLUE = "59,130,246";

type NetworkParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
};

type Bubble = {
  x: number;
  y: number;
  size: number;
  vy: number;
  wobble: number;
  alpha: number;
};

export function OceanBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const network: NetworkParticle[] = Array.from({ length: 40 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: 1 + Math.random() * 1.5,
    }));

    const bubbles: Bubble[] = Array.from({ length: 18 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 3 + Math.random() * 6,
      vy: 0.2 + Math.random() * 0.5,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.08 + Math.random() * 0.12,
    }));

    const threshold = 130;
    const thresholdSq = threshold * threshold;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Particle network layer (Halo ocean wallpaper).
      ctx.save();
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < network.length; i += 1) {
        const particle = network[i];
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (particle.x < 0 || particle.x > width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > height) particle.vy *= -1;

        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${BLUE},0.5)`;
        ctx.fill();

        for (let j = i + 1; j < network.length; j += 1) {
          const other = network[j];
          const dx = particle.x - other.x;
          const dy = particle.y - other.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < thresholdSq) {
            ctx.beginPath();
            ctx.moveTo(particle.x, particle.y);
            ctx.lineTo(other.x, other.y);
            ctx.strokeStyle = `rgba(${BLUE},${(
              0.12 *
              (1 - Math.sqrt(distSq) / threshold)
            ).toFixed(3)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // Rising bubbles layer (Halo ocean FX).
      for (const bubble of bubbles) {
        bubble.y -= bubble.vy;
        bubble.x += Math.sin(bubble.wobble) * 0.3;
        bubble.wobble += 0.02;
        bubble.size *= 0.9998;
        if (bubble.y < -20 || bubble.size < 1) {
          bubble.y = height + 10;
          bubble.x = Math.random() * width;
          bubble.size = 3 + Math.random() * 6;
        }

        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${BLUE},${bubble.alpha.toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(
          bubble.x - bubble.size * 0.25,
          bubble.y - bubble.size * 0.25,
          bubble.size * 0.3,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
