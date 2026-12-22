"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";

import { LOCALE_COOKIE, htmlLang, type Locale } from "./config";
import { translate, type TranslationKey } from "./dictionaries";

type I18nContextValue = {
  locale: Locale;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  setLocale: (next: Locale) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      document.documentElement.lang = htmlLang(locale);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [locale]);

  const setLocale = useCallback(
    (next: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      try {
        window.localStorage.setItem(LOCALE_COOKIE, next);
      } catch {
        // ignore storage failures
      }
      document.documentElement.lang = htmlLang(next);
      router.refresh();
    },
    [router]
  );
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: (key, params) => translate(locale, key, params),
      setLocale,
    }),
    [locale, setLocale]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within LocaleProvider");
  }
  return context;
}

export function useTranslations() {
  return useI18n().t;
}

export function useLocale() {
  return useI18n().locale;
}
