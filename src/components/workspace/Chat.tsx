import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  createConversation,
  getConversation,
  listConversations,
  sendMessage,
  setMode,
  type ChatMode,
  type Conversation,
  type ConversationDetail,
  type Source,
} from "@/lib/api";
import { Markdown } from "./Markdown";
import { ModeSwitch } from "./ModeSwitch";

const message = (e: unknown) =>
  e instanceof ApiError ? e.detail : "Something went wrong. Try again.";

export function Chat({ source }: { source: Source }) {
  const [threads, setThreads] = useState<Conversation[]>([]);
  const [chat, setChat] = useState<ConversationDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const run = useCallback(async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(
    () =>
      run(async () => {
        let list = await listConversations(source.id);
        if (!list.length) list = [await createConversation(source.id, "tutor")];
        list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
        setThreads(list);
        setChat(await getConversation(list[0]!.id));
      }),
    [run, source.id],
  );

  useEffect(() => void load(), [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [chat?.messages.length, busy]);

  const open = (convId: string) =>
    run(async () => {
      setFallback(false);
      setChat(await getConversation(convId));
    });
  const addThread = () =>
    run(async () => {
      const c = await createConversation(
        source.id,
        chat?.mode ?? "tutor",
        `Thread ${threads.length + 1}`,
      );
      setThreads([c, ...threads]);
      setChat({ ...c, messages: [] });
    });
  const changeMode = (mode: ChatMode) =>
    run(async () => {
      if (!chat) return;
      await setMode(chat.id, mode);
      setChat({ ...chat, mode });
    });
  const send = () => {
    const content = draft.trim();
    if (!chat || !content || busy) return;
    void run(async () => {
      const turn = await sendMessage(chat.id, content);
      setChat({
        ...chat,
        rolling_summary: turn.rolling_summary,
        messages: [...chat.messages, turn.user_message, turn.assistant_message],
      });
      setFallback(turn.fallback_used);
      setDraft(""); // only after success, so a failed send keeps the text
    });
  };
  const digest = source.digest_json;

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-border p-3">
        <h1 className="mr-auto font-semibold">{source.title}</h1>
        <span className="text-sm text-muted-foreground">
          {source.estimated_tokens.toLocaleString()} tokens
        </span>
        <ModeSwitch
          mode={chat?.mode ?? "tutor"}
          disabled={busy || !chat}
          onChange={(m) => void changeMode(m)}
        />
        <select
          aria-label="Thread"
          className="rounded-md border border-input bg-card p-2"
          disabled={busy}
          value={chat?.id ?? ""}
          onChange={(e) => void open(e.target.value)}
        >
          {threads.map((t, i) => (
            <option key={t.id} value={t.id}>
              {t.title || `Thread ${threads.length - i}`}
            </option>
          ))}
        </select>
        <Button variant="outline" disabled={busy} onClick={() => void addThread()}>
          + Thread
        </Button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {chat?.mode === "feynman" && (
          <p className="rounded-md border border-primary p-3">
            Explain an idea in your own words and the coach will look for gaps.
          </p>
        )}
        {digest && (
          <details className="rounded-md border border-border p-3">
            <summary>Source digest</summary>
            <p>{digest.overall_summary}</p>
            {digest.sections.map((s) => (
              <p key={s.index}>
                <strong>{s.title}:</strong> {s.summary}
              </p>
            ))}
          </details>
        )}
        {chat?.rolling_summary && (
          <details className="rounded-md border border-border p-3">
            <summary>Session summary</summary>
            <p>{chat.rolling_summary}</p>
          </details>
        )}
        {chat && !chat.messages.length && (
          <p className="text-muted-foreground">Ask a question about this source to begin.</p>
        )}
        {chat?.messages.map((m) => (
          <article
            key={m.id}
            className={`max-w-3xl rounded-xl border border-border p-3 ${m.role === "user" ? "ml-auto bg-background" : "bg-card"}`}
          >
            <p className="mb-1 text-sm text-muted-foreground">
              {m.role === "user" ? "You" : "Companion"}, {m.mode === "tutor" ? "Tutor" : "Feynman"}
            </p>
            {m.role === "user" ? (
              <p className="whitespace-pre-wrap break-words">{m.content}</p>
            ) : (
              <Markdown text={m.content} />
            )}
            {/* Level 2 citations go here. */}
          </article>
        ))}
        {busy && (
          <p role="status" className="text-muted-foreground">
            {draft ? "Companion is typing…" : "Loading…"}
          </p>
        )}
        <div ref={end} />
      </div>

      <footer className="border-t border-border p-3">
        {fallback && (
          <p role="status" className="mb-2 text-sm">
            The AI was unavailable, so this is a fallback reply.
          </p>
        )}
        {error && (
          <p role="alert" className="form-error mb-2">
            {error}{" "}
            {!chat && (
              <button className="underline" onClick={() => void load()}>
                Try again
              </button>
            )}
          </p>
        )}
        <div className="flex items-end gap-2">
          <Button variant="outline" disabled aria-label="Voice input, not available yet">
            <Mic size={18} />
          </Button>
          <textarea
            aria-label="Message"
            rows={2}
            maxLength={4000}
            value={draft}
            readOnly={busy}
            placeholder="Enter to send, Shift+Enter for a new line"
            className="flex-1 rounded-lg border border-input bg-card p-2"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button
            className="button-primary"
            disabled={busy || !chat || !draft.trim()}
            onClick={send}
            aria-label="Send"
          >
            <Send size={18} />
          </Button>
        </div>
      </footer>
    </section>
  );
}
