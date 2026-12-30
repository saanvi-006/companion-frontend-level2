import { useEffect, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
import {
  ApiError,
  createConversation,
  createSource,
  type ChatMode,
  type Conversation,
  type Source,
} from "@/lib/api";
import {
  clearNewSessionDraft,
  readNewSessionDraft,
  saveNewSessionDraft,
} from "@/lib/study-storage";
import { ModeSwitch } from "./ModeSwitch";

export function NewSession({
  name,
  menuButton,
  onCreated,
}: {
  name: string;
  menuButton?: ReactNode;
  onCreated: (s: Source, c: Conversation) => void;
}) {
  const [initial] = useState(() => readNewSessionDraft());
  const [title, setTitle] = useState(initial.title);
  const [text, setText] = useState(initial.text);
  const [mode, setMode] = useState<ChatMode>(initial.mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    saveNewSessionDraft({ title, text, mode });
  }, [title, text, mode]);

  async function start() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const source = await createSource(title.trim(), text);
      // If this fails the source is still saved; opening it creates the chat.
      const chat = await createConversation(source.id, mode);
      clearNewSessionDraft();
      setTitle("");
      setText("");
      setMode("tutor");
      onCreated(source, chat);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center px-3 sm:px-4">{menuButton}</header>
      <section className="flex flex-1 overflow-y-auto px-3 sm:px-4">
        <div className="view-enter m-auto w-full max-w-2xl space-y-4 py-6 pb-10">
          <h1 className="break-words text-center text-2xl font-medium tracking-tight sm:text-3xl">
            What are we studying, {name}?
          </h1>
          <div className="rounded-2xl border border-input bg-card p-3 shadow-sm focus-within:border-primary sm:rounded-3xl sm:p-4">
            <input
              id="session-title"
              name="title"
              aria-label="Title (optional)"
              placeholder="Title (optional)"
              maxLength={200}
              value={title}
              className="w-full min-w-0 bg-transparent pb-2 font-medium outline-none"
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              id="study-text"
              name="raw_text"
              aria-label="Study text"
              placeholder="Paste your notes, then press Enter"
              value={text}
              autoFocus
              readOnly={busy}
              className="min-h-36 w-full min-w-0 resize-none bg-transparent outline-none sm:min-h-40"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void start();
                }
              }}
            />
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ModeSwitch mode={mode} onChange={setMode} />
              <span className="text-xs text-muted-foreground">
                about {Math.floor(text.length / 4).toLocaleString()} tokens
              </span>
              <button
                type="button"
                aria-label="Start studying"
                disabled={busy || !text.trim()}
                onClick={() => void start()}
                className="ml-auto shrink-0 cursor-pointer rounded-full bg-primary p-2 text-primary-foreground transition-all duration-200 ease-out hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </div>
          {busy && (
            <p role="status" className="animate-pulse text-center text-muted-foreground">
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
    </div>
  );
}
