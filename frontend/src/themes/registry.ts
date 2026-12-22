import { flavorTheme } from "./flavor";
import { harmonyTheme } from "./harmony";
import type { ThemeDefinition, ThemeId } from "./types";

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  flavor: flavorTheme,
  harmony: harmonyTheme,
};

export const THEME_LIST: ThemeDefinition[] = [flavorTheme, harmonyTheme];

export const DEFAULT_THEME_ID: ThemeId = "harmony";

export function resolveTheme(themeId: string | undefined | null): ThemeDefinition {
  if (themeId && themeId in THEMES) {
    return THEMES[themeId as ThemeId];
  }
  return THEMES[DEFAULT_THEME_ID];
}
