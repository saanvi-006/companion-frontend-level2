import { useState } from "react";
import { ArrowUp } from "lucide-react";
import {
  ApiError,
  createConversation,
  createSource,
  type ChatMode,
  type Conversation,
  type Source,
} from "@/lib/api";
import { ModeSwitch } from "./ModeSwitch";

export function NewSession({
  name,
  onCreated,
}: {
  name: string;
  onCreated: (s: Source, c: Conversation) => void;
}) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<ChatMode>("tutor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const source = await createSource(title.trim(), text);
      // If this fails the source is still saved; opening it creates the chat.
      const chat = await createConversation(source.id, mode);
      onCreated(source, chat);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-1 overflow-y-auto px-4">
      <div className="m-auto w-full max-w-2xl space-y-4 pb-10">
        <h1 className="text-center text-3xl">What are we studying, {name}?</h1>
        <div className="rounded-3xl border border-input bg-card p-4 shadow-sm focus-within:border-primary">
          <input
            aria-label="Title (optional)"
            placeholder="Title (optional)"
            maxLength={200}
            value={title}
            className="w-full bg-transparent pb-2 font-medium outline-none"
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            aria-label="Study text"
            placeholder="Paste your notes, then press Enter"
            value={text}
            autoFocus
            readOnly={busy}
            className="min-h-40 w-full resize-none bg-transparent outline-none"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void start();
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <ModeSwitch mode={mode} onChange={setMode} />
            <span className="text-xs text-muted-foreground">
              about {Math.floor(text.length / 4).toLocaleString()} tokens
            </span>
            <button
              aria-label="Start studying"
              disabled={busy || !text.trim()}
              onClick={() => void start()}
              className="ml-auto rounded-full bg-primary p-2 text-primary-foreground disabled:opacity-40"
            >
              <ArrowUp size={18} />
            </button>
          </div>
        </div>
        {busy && (
          <p role="status" className="animate-pulse text-center">
            Reading your notes…
          </p>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <p className="text-center text-xs text-muted-foreground">
          Shift+Enter adds a new line. Your text is sent to the Gemini API, so leave out
          confidential details.
        </p>
      </div>
    </section>
  );
}
