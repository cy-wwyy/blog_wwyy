import { cookies } from "next/headers";

import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { translate, type TranslationKey } from "./dictionaries";

// The language switcher is hidden for now; keep detection code for future use.
export const LOCALE_SWITCH_ENABLED = false;

export async function getLocale(): Promise<Locale> {
  if (!LOCALE_SWITCH_ENABLED) return DEFAULT_LOCALE;
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function getTranslator(locale: Locale) {
  return (key: TranslationKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
}
