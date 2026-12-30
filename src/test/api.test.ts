import { afterEach, describe, expect, it, vi } from "vitest";
import {
  exportFile,
  getCurrentUser,
  getStoredToken,
  storeAuthSession,
  type AuthSession,
} from "@/lib/api";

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

  it("surfaces backend detail and clears expired token on failed download", async () => {
    storeAuthSession(session);
    reply(401, '{"detail":"Session expired. Please log in again."}');
    await expect(exportFile("pdf", { artifact_id: "a1" })).rejects.toMatchObject({
      status: 401,
      detail: "Session expired. Please log in again.",
    });
    expect(getStoredToken()).toBeNull();
  });

  it("surfaces backend validation detail on non-401 download failure without logging out", async () => {
    storeAuthSession(session);
    reply(422, '{"detail":"Select at least one message to export."}');
    await expect(
      exportFile("md", { conversation_id: "c1", message_ids: [] }),
    ).rejects.toMatchObject({
      status: 422,
      detail: "Select at least one message to export.",
    });
    expect(getStoredToken()).toBe("t");
  });
});
