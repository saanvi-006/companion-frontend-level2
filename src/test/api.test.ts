import { afterEach, describe, expect, it } from "vitest";

import {
  ApiError,
  clearAuthSession,
  getCurrentUser,
  getSettings,
  login,
  signUp,
  storeAuthSession,
  updateSettings,
} from "@/lib/api";
import { DEFAULT_PREFERENCES } from "@/lib/preferences";

afterEach(() => {
  clearAuthSession();
  window.localStorage.clear();
});

describe("mock authentication and settings", () => {
  it("creates a profile, signs in, and persists the profile's settings", async () => {
    const created = await signUp({
      email: "reader@example.com",
      password: "study-safe-password",
      display_name: "Avery Reader",
    });
    expect(created.user.display_name).toBe("Avery Reader");
    expect(created.expires_in).toBeGreaterThan(0);

    storeAuthSession(created);
    expect(await getCurrentUser()).toEqual(created.user);
    expect(await getSettings()).toMatchObject({
      email: "reader@example.com",
      display_name: "Avery Reader",
      ...DEFAULT_PREFERENCES,
    });

    const settings = await updateSettings({ theme: "dark", font_family: "atkinson", display_name: "Avery" });
    expect(settings).toMatchObject({ theme: "dark", font_family: "atkinson", display_name: "Avery" });
    expect(await login({ email: "reader@example.com", password: "study-safe-password" })).toMatchObject({
      user: { display_name: "Avery" },
    });
  });

  it("reports duplicate accounts and invalid credentials with their expected statuses", async () => {
    await signUp({ email: "duplicate@example.com", password: "study-safe-password", display_name: "Reader" });
    await expect(signUp({ email: "duplicate@example.com", password: "study-safe-password", display_name: "Reader" }))
      .rejects.toMatchObject({ status: 409 });
    await expect(login({ email: "duplicate@example.com", password: "wrong-password" }))
      .rejects.toMatchObject({ status: 401 });
    await expect(signUp({ email: "not-an-email", password: "short", display_name: "Reader" }))
      .rejects.toBeInstanceOf(ApiError);
  });
});