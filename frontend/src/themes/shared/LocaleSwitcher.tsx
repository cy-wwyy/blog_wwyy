"use client";

import { GlobeIcon } from "lucide-react";

import { useI18n } from "@/lib/i18n/client";
import { localeNativeName, otherLocale } from "@/lib/i18n/config";

export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const { locale, t, setLocale } = useI18n();
  const next = otherLocale(locale);
  return (
    <button
      type="button"
      className={`locale-switcher ${className}`.trim()}
      onClick={() => setLocale(next)}
      aria-label={`${t("locale.switchTo")}: ${localeNativeName(next)}`}
      title={t("locale.switchTo")}
    >
      <GlobeIcon aria-hidden="true" style={{ width: 14, height: 14 }} />
      <span>{localeNativeName(next)}</span>
    </button>
  );
}
