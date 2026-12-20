"use client";

import { useEffect } from "react";

/**
 * Progressive enhancement for rendered article HTML:
 * - adds a copy button to every .codeblock
 * - opens a simple lightbox when clicking images inside .article-content
 */
export function ArticleEnhancer() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    document.querySelectorAll<HTMLElement>(".codeblock").forEach((block) => {
      if (block.dataset.enhanced === "true") return;
      block.dataset.enhanced = "true";
      const bar = block.querySelector<HTMLElement>(".codeblock__bar");
      const code = block.querySelector<HTMLElement>("pre code");
      if (!bar || !code) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "codeblock__copy";
      button.textContent = "复制";
      let timer = 0;
      const onClick = async () => {
        const lines = Array.from(code.querySelectorAll(".ln")).map(
          (line) => line.textContent ?? ""
        );
        const text = lines.length ? lines.join("\n") : (code.textContent ?? "");
        try {
          await navigator.clipboard.writeText(text);
          button.textContent = "已复制";
        } catch {
          button.textContent = "复制失败";
        }
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          button.textContent = "复制";
        }, 1500);
      };
      button.addEventListener("click", onClick);
      bar.appendChild(button);
      cleanups.push(() => {
        button.removeEventListener("click", onClick);
        button.remove();
        delete block.dataset.enhanced;
      });
    });

    const onImageClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.tagName !== "IMG") return;
      const img = target as HTMLImageElement;
      if (!img.closest(".article-content") || img.closest("a")) return;
      event.preventDefault();
      const overlay = document.createElement("div");
      overlay.className = "lightbox";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "查看图片");
      overlay.innerHTML = `<img class="lightbox__img" alt="" /><button type="button" class="lightbox__close" aria-label="关闭"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
      const big = overlay.querySelector<HTMLImageElement>(".lightbox__img");
      if (!big) return;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt || "";
      const close = () => {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
      };
      const onKey = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key === "Escape") close();
      };
      overlay.addEventListener("click", close);
      document.addEventListener("keydown", onKey);
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add("is-open"));
      cleanups.push(close);
    };
    document.addEventListener("click", onImageClick);

    return () => {
      document.removeEventListener("click", onImageClick);
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}
