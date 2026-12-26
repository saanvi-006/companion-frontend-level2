import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser, getStoredToken, storeAuthSession, type AuthSession } from "@/lib/api";

const session = { access_token: "t", expires_in: 60 } as AuthSession;
const reply = (status: number, body: string) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status })),
  );
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("session handling", () => {
  it("keeps the token when the server is down", async () => {
    storeAuthSession(session);
    reply(502, "");
    await expect(getCurrentUser()).rejects.toMatchObject({ status: 0 });
    expect(getStoredToken()).toBe("t");
  });

  it("drops the token when the server rejects it", async () => {
    storeAuthSession(session);
    reply(401, '{"detail":"Session expired."}');
    await expect(getCurrentUser()).rejects.toMatchObject({ status: 401 });
    expect(getStoredToken()).toBeNull();
  });
});
