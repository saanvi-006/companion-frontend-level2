import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createConversation,
  exportFile,
  getCurrentUser,
  getStoredToken,
  storeAuthSession,
  uploadSource,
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

  it("uploads a file with FormData without a JSON Content-Type header", async () => {
    storeAuthSession(session);
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          '{"id":"s1","title":"Doc","source_type":"pdf","estimated_tokens":10,"strategy":"rag","digest_json":null}',
          { status: 201 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const file = new File(["%PDF-1.4"], "doc.pdf", { type: "application/pdf" });
    await uploadSource(file, "My Doc");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/sources/upload");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  it("sends source_ids when creating a multi-document conversation", async () => {
    storeAuthSession(session);
    const fetchSpy = vi.fn(
      async () =>
        new Response(
          '{"id":"c1","source_id":"s1","source_ids":["s1","s2"],"title":"Multi","mode":"tutor","rolling_summary":"","updated_at":"2026-12-31T00:00:00Z"}',
          { status: 201 },
        ),
    );
    vi.stubGlobal("fetch", fetchSpy);

    await createConversation(["s1", "s2"], "tutor");

    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/conversations");
    expect(JSON.parse(String(init.body))).toEqual({
      source_ids: ["s1", "s2"],
      mode: "tutor",
      title: "",
    });
  });
});
