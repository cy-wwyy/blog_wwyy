"use client";

import { BookmarkCheckIcon, BookmarkIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { useTranslations } from "@/lib/i18n/client";

export const READ_LATER_KEY = "blog-read-later";

export interface ReadLaterItem {
  slug: string;
  title: string;
  saved_at: number;
}

export function loadReadLater(): ReadLaterItem[] {
  try {
    const raw = window.localStorage.getItem(READ_LATER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ReadLaterItem =>
        Boolean(item) &&
        typeof (item as ReadLaterItem).slug === "string" &&
        typeof (item as ReadLaterItem).title === "string"
    );
  } catch {
    return [];
  }
}

export function storeReadLater(items: ReadLaterItem[]) {
  try {
    window.localStorage.setItem(READ_LATER_KEY, JSON.stringify(items));
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new Event("read-later-change"));
}

export function ReadLaterButton({ slug, title }: { slug: string; title: string }) {
  const t = useTranslations();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSaved(loadReadLater().some((item) => item.slug === slug));
    };
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener("read-later-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("read-later-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, [slug]);

  function toggle() {
    const items = loadReadLater();
    if (items.some((item) => item.slug === slug)) {
      storeReadLater(items.filter((item) => item.slug !== slug));
      setSaved(false);
    } else {
      storeReadLater([
        { slug, title, saved_at: Date.now() },
        ...items.filter((item) => item.slug !== slug),
      ]);
      setSaved(true);
    }
  }

  return (
    <button
      type="button"
      className={`post-share__btn read-later-btn${saved ? " is-saved" : ""}`}
      onClick={toggle}
      aria-pressed={saved}
    >
      {saved ? (
        <BookmarkCheckIcon aria-hidden="true" />
      ) : (
        <BookmarkIcon aria-hidden="true" />
      )}
      <span>{saved ? t("readLater.saved") : t("readLater.add")}</span>
    </button>
  );
}
