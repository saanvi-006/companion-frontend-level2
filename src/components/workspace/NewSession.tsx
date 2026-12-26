import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, createConversation, createSource, type ChatMode, type Source } from "@/lib/api";
import { ModeSwitch } from "./ModeSwitch";

export function NewSession({ onCreated }: { onCreated: (s: Source) => void }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<ChatMode>("tutor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");
    try {
      const source = await createSource(title.trim(), text);
      // If this fails the source is still saved; opening it creates the chat.
      await createConversation(source.id, mode).catch(() => undefined);
      onCreated(source);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl space-y-4 overflow-y-auto p-6">
      <h1 className="text-2xl font-semibold">New study session</h1>
      <label className="block">
        Title (optional)
        <input
          className="auth-input mt-1"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <ModeSwitch mode={mode} onChange={setMode} />
      <label className="block">
        Study text
        <textarea
          className="mt-1 min-h-64 w-full rounded-lg border border-input bg-card p-3"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {text.length.toLocaleString()} characters, about{" "}
          {Math.floor(text.length / 4).toLocaleString()} tokens
        </span>
        <span className="rounded-full border border-border px-2">
          PDF/DOCX upload coming in Level 2
        </span>
      </p>
      <p className="text-sm text-muted-foreground">
        Text you submit is sent to the configured Gemini API. Leave out personal or confidential
        details.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button
        className="button-primary"
        disabled={busy || !text.trim()}
        onClick={() => void start()}
      >
        {busy ? "Preparing your notes…" : "Start Studying"}
      </Button>
    </section>
  );
}
