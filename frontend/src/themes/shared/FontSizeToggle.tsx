"use client";

import { useEffect, useState } from "react";

import { useTranslations } from "@/lib/i18n/client";

const FONT_KEY = "blog-article-font";
const SIZES = [
  { id: "sm", labelKey: "fontSize.small" },
  { id: "md", labelKey: "fontSize.medium" },
  { id: "lg", labelKey: "fontSize.large" },
] as const;

type FontSizeId = (typeof SIZES)[number]["id"];

function isFontSize(value: string | null): value is FontSizeId {
  return value === "sm" || value === "md" || value === "lg";
}

function applyArticleFont(next: FontSizeId) {
  document.documentElement.setAttribute("data-article-font", next);
}

export function FontSizeToggle() {
  const t = useTranslations();
  const [size, setSize] = useState<FontSizeId>("md");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(FONT_KEY);
      } catch {
        stored = null;
      }
      const next = isFontSize(stored) ? stored : "md";
      setSize(next);
      applyArticleFont(next);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function choose(next: FontSizeId) {
    setSize(next);
    try {
      window.localStorage.setItem(FONT_KEY, next);
    } catch {
      // ignore storage failures
    }
    applyArticleFont(next);
  }

  return (
    <div className="font-size-toggle" role="group" aria-label={t("fontSize.label")}>
      <span className="font-size-toggle__label">{t("fontSize.label")}</span>
      {SIZES.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`font-size-toggle__btn${size === item.id ? " is-active" : ""}`}
          aria-pressed={size === item.id}
          onClick={() => choose(item.id)}
        >
          {t(item.labelKey)}
        </button>
      ))}
    </div>
  );
}
