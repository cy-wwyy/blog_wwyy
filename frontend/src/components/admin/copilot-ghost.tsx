"use client";

import { createPortal } from "react-dom";

import type { RichGhostState } from "@/lib/copilot-rich";

export function CopilotGhostOverlay({
  ghost,
}: {
  ghost: RichGhostState | null;
}) {
  if (!ghost || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="copilot-ghost-rich"
      aria-hidden="true"
      style={{
        position: "fixed",
        left: ghost.left,
        top: ghost.top,
        maxWidth: ghost.maxWidth,
        fontSize: ghost.fontSize,
        fontFamily: ghost.fontFamily,
        lineHeight: ghost.lineHeight,
        color: "#9ca3af",
        opacity: 0.78,
        pointerEvents: "none",
        whiteSpace: "pre-wrap",
        zIndex: 70,
      }}
    >
      {ghost.suggestion}
      <span className="copilot-ghost-hint">
        {" Tab 接受 · Esc 忽略 · Alt+\\ 触发"}
      </span>
    </div>,
    document.body
  );
}

export function CopilotLoadingOverlay({ loading }: { loading: boolean }) {
  if (!loading || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="copilot-loading-indicator"
      role="status"
      aria-live="polite"
    >
      <span className="copilot-loading-spinner" aria-hidden="true" />
      <span>AI 续写中…</span>
    </div>,
    document.body
  );
}
