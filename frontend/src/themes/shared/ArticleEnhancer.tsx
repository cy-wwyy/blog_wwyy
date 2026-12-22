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

    // Heading anchor links: hover shows a "#" that copies the section URL.
    document
      .querySelectorAll<HTMLElement>(".article-content h2[id], .article-content h3[id], .article-content h4[id]")
      .forEach((heading) => {
        if (heading.dataset.anchorEnhanced === "true") return;
        heading.dataset.anchorEnhanced = "true";
        const anchor = document.createElement("a");
        anchor.className = "heading-anchor";
        anchor.href = `#${heading.id}`;
        anchor.setAttribute("aria-label", "复制本节链接");
        anchor.title = "复制本节链接";
        anchor.textContent = "#";
        const onClick = async () => {
          const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${heading.id}`;
          try {
            await navigator.clipboard.writeText(url);
            anchor.dataset.copied = "true";
            window.setTimeout(() => {
              delete anchor.dataset.copied;
            }, 1500);
          } catch {
            // Clipboard may be unavailable; the anchor still navigates.
          }
        };
        anchor.addEventListener("click", onClick);
        heading.appendChild(anchor);
        cleanups.push(() => {
          anchor.removeEventListener("click", onClick);
          anchor.remove();
          delete heading.dataset.anchorEnhanced;
        });
      });

    // Fade images in once decoded (only hides images that are not loaded yet).
    document.querySelectorAll<HTMLImageElement>(".article-content img").forEach((img) => {
      img.decoding = "async";
      if (img.classList.contains("is-loaded") || img.classList.contains("img-fade")) return;
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add("is-loaded");
        return;
      }
      img.classList.add("img-fade");
      const onLoad = () => {
        img.classList.add("is-loaded");
        img.removeEventListener("load", onLoad);
        img.removeEventListener("error", onLoad);
      };
      img.addEventListener("load", onLoad);
      img.addEventListener("error", onLoad);
      cleanups.push(() => {
        img.removeEventListener("load", onLoad);
        img.removeEventListener("error", onLoad);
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

    let cancelled = false;

    const mathNodes = Array.from(
      document.querySelectorAll<HTMLElement>(".article-content .math")
    ).filter((node) => node.dataset.mathEnhanced !== "true");
    if (mathNodes.length > 0) {
      void import("katex")
        .then(({ default: katex }) => {
          if (cancelled) return;
          mathNodes.forEach((node) => {
            const tex = (node.textContent ?? "").trim();
            if (!tex) return;
            try {
              node.innerHTML = katex.renderToString(tex, {
                displayMode: node.classList.contains("block"),
                throwOnError: false,
                strict: "ignore",
              });
              node.dataset.mathEnhanced = "true";
            } catch {
              // Keep the raw TeX visible if rendering fails.
            }
          });
        })
        .catch(() => {
          // KaTeX failed to load; raw TeX remains readable.
        });
    }

    const mermaidNodes = Array.from(
      document.querySelectorAll<HTMLElement>(".article-content .mermaid")
    ).filter((node) => node.dataset.mermaidEnhanced !== "true");
    if (mermaidNodes.length > 0) {
      void import("mermaid")
        .then(async ({ default: mermaid }) => {
          if (cancelled) return;
          const isDark = document.documentElement.dataset.mode !== "light";
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: isDark ? "dark" : "default",
          });
          try {
            await mermaid.run({ nodes: mermaidNodes });
          } catch {
            // Leave the source visible if a diagram is malformed.
          }
          mermaidNodes.forEach((node) => {
            node.dataset.mermaidEnhanced = "true";
          });
        })
        .catch(() => {
          // Mermaid failed to load; raw diagram source remains visible.
        });
    }

    return () => {
      cancelled = true;
      document.removeEventListener("click", onImageClick);
      cleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  return null;
}
