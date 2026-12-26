import { afterEach, describe, expect, it } from "vitest";

import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  normalizePreferences,
  readPreferences,
} from "@/lib/preferences";

afterEach(() => {
  window.localStorage.clear();
  applyPreferences(DEFAULT_PREFERENCES);
});

describe("reading preferences", () => {
  it("applies and persists theme, typography, and reduced motion", () => {
    const preferences = {
      ...DEFAULT_PREFERENCES,
      theme: "dark" as const,
      font_family: "lexend" as const,
      font_size: "lg" as const,
      line_spacing: "loose" as const,
      reduce_motion: true,
    };

    applyPreferences(preferences);

    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.dataset["fontFamily"]).toBe("lexend");
    expect(document.documentElement.dataset["fontSize"]).toBe("lg");
    expect(document.documentElement.dataset["lineSpacing"]).toBe("loose");
    expect(document.documentElement.dataset["reduceMotion"]).toBe("true");
    expect(readPreferences()).toEqual(preferences);
  });

  it("falls back to supported defaults for unknown saved values", () => {
    expect(normalizePreferences({ theme: "midnight", font_family: "comic" })).toEqual(
      DEFAULT_PREFERENCES,
    );
  });
});
