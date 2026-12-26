export type Theme = "light" | "dark";
export type FontFamily = "system" | "lexend" | "atkinson";
export type FontSize = "sm" | "md" | "lg";
export type LineSpacing = "normal" | "relaxed" | "loose";

export interface Preferences {
  theme: Theme;
  font_family: FontFamily;
  font_size: FontSize;
  line_spacing: LineSpacing;
  reduce_motion: boolean;
}

const STORAGE_KEY = "sc_preferences";

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "light",
  font_family: "system",
  font_size: "md",
  line_spacing: "normal",
  reduce_motion: false,
};

export function normalizePreferences(value: unknown): Preferences {
  if (value === null || typeof value !== "object") return { ...DEFAULT_PREFERENCES };
  const record = value as Record<string, unknown>;
  return {
    theme: record["theme"] === "dark" ? "dark" : "light",
    font_family: isFontFamily(record["font_family"]) ? record["font_family"] : "system",
    font_size: isFontSize(record["font_size"]) ? record["font_size"] : "md",
    line_spacing: isLineSpacing(record["line_spacing"]) ? record["line_spacing"] : "normal",
    reduce_motion: record["reduce_motion"] === true,
  };
}

export function readPreferences(): Preferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFERENCES };
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value ? normalizePreferences(JSON.parse(value) as unknown) : { ...DEFAULT_PREFERENCES };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function applyPreferences(preferences: Preferences): void {
  if (typeof window === "undefined") return;
  const normalized = normalizePreferences(preferences);
  const root = window.document.documentElement;
  root.dataset["theme"] = normalized.theme;
  root.dataset["fontFamily"] = normalized.font_family;
  root.dataset["fontSize"] = normalized.font_size;
  root.dataset["lineSpacing"] = normalized.line_spacing;
  root.dataset["reduceMotion"] = String(normalized.reduce_motion);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // The preference still applies for this page view when storage is unavailable.
  }
}

export function preferencesFromSettings(settings: Preferences): Preferences {
  return normalizePreferences(settings);
}

function isFontFamily(value: unknown): value is FontFamily {
  return value === "system" || value === "lexend" || value === "atkinson";
}

function isFontSize(value: unknown): value is FontSize {
  return value === "sm" || value === "md" || value === "lg";
}

function isLineSpacing(value: unknown): value is LineSpacing {
  return value === "normal" || value === "relaxed" || value === "loose";
}
