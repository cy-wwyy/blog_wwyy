"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { components } from "@/lib/api/schema";
import { useTranslations } from "@/lib/i18n/client";
import { formatDate } from "@/lib/format";

import { Highlight } from "./Highlight";

type PostCard = components["schemas"]["SearchResultPublic"];
type PopularTag = { id: string; name: string; slug: string };

const RECENT_KEY = "blog-recent-searches";
const MAX_RECENT = 6;

function loadRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function storeRecent(items: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  } catch {
    // ignore storage failures
  }
}

export function SearchOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const t = useTranslations();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PostCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [searched, setSearched] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [popularTags, setPopularTags] = useState<PopularTag[]>([]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => setRecent(loadRecent()));
    fetch("/api/v1/public/tags")
      .then((response) => (response.ok ? response.json() : []))
      .then((data: PopularTag[]) => {
        if (!cancelled && Array.isArray(data)) setPopularTags(data.slice(0, 12));
      })
      .catch(() => {
        // Suggestions are optional.
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [open]);

  const rememberQuery = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    setRecent((current) => {
      const next = [trimmed, ...current.filter((item) => item !== trimmed)].slice(
        0,
        MAX_RECENT
      );
      storeRecent(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/v1/public/search?q=${encodeURIComponent(trimmed)}&page_size=20`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error("search failed");
        const data = (await response.json()) as { items: PostCard[] };
        setResults(data.items);
        setActiveIndex(0);
        setSearched(true);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setResults([]);
          setSearched(true);
        }
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const go = useCallback(
    (index: number) => {
      const item = results[index];
      if (!item) return;
      rememberQuery(query);
      onClose();
      router.push(`/post/${item.slug}`);
    },
    [onClose, query, rememberQuery, results, router]
  );

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (results[activeIndex]) go(activeIndex);
      else if (query.trim()) {
        rememberQuery(query);
        onClose();
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  function chooseTerm(term: string) {
    setQuery(term);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function clearRecent() {
    setRecent([]);
    storeRecent([]);
  }

  if (!open) return null;

  const trimmedQuery = query.trim();
  const visibleResults = trimmedQuery ? results : [];

  return (
    <div
      className="search-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t("search.aria")}
      onKeyDown={handleKeyDown}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="search-modal">
        <div className="search-header">
          <span className="search-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            ref={inputRef}
            className="search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="search-close"
            onClick={onClose}
            aria-label={t("search.close")}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="search-results">
          {loading && results.length === 0 ? (
            <div className="search-empty">{t("search.loading")}</div>
          ) : null}
          {!loading && trimmedQuery && searched && visibleResults.length === 0 ? (
            <div className="search-empty">{t("search.empty")}</div>
          ) : null}
          {!trimmedQuery ? (
            <>
              {recent.length > 0 ? (
                <div className="search-recent">
                  <div className="search-recent__head">
                    <span>{t("search.recent")}</span>
                    <button type="button" className="search-recent__clear" onClick={clearRecent}>
                      {t("search.clear")}
                    </button>
                  </div>
                  <div className="search-recent__list">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        className="search-recent__item"
                        onClick={() => chooseTerm(term)}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {popularTags.length > 0 ? (
                <div className="search-recent">
                  <div className="search-recent__head">
                    <span>{t("search.popularTags")}</span>
                  </div>
                  <div className="search-recent__list">
                    {popularTags.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        className="search-recent__item"
                        onClick={() => chooseTerm(tag.name)}
                      >
                        #{tag.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="search-empty">
                {t("search.hint")}
                <span className="search-kbd">{t("search.kbdNavigate")}</span>
                <span className="search-kbd">{t("search.kbdOpen")}</span>
                <span className="search-kbd">{t("search.kbdClose")}</span>
              </div>
            </>
          ) : null}
          {visibleResults.map((item, index) => (
            <Link
              key={item.id}
              href={`/post/${item.slug}`}
              className={
                "search-result-item" + (index === activeIndex ? " is-active" : "")
              }
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => {
                rememberQuery(query);
                onClose();
              }}
            >
              <div className="search-result-item__title">
                <Highlight text={item.title} query={trimmedQuery} />
                <span className="search-arrow" aria-hidden="true">
                  →
                </span>
              </div>
              {item.excerpt || item.summary ? (
                <div className="search-result-item__excerpt">
                  <Highlight
                    text={item.excerpt ?? item.summary ?? ""}
                    query={trimmedQuery}
                  />
                </div>
              ) : null}
              <div className="search-result-item__meta">
                <span className="search-result-item__tags">
                  {item.tags.slice(0, 3).map((tag) => (
                    <span key={tag.id} className="search-result-item__tag">
                      {tag.name}
                    </span>
                  ))}
                </span>
                <span className="search-result-item__date">
                  {formatDate(item.published_at)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
