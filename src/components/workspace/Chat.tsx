import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import {
  ApiError,
  getConversation,
  makeArtifact,
  renameChat,
  sendMessage,
  setMode,
  type Artifact,
  type ChatMode,
  type Conversation,
  type ConversationDetail,
  type Source,
} from "@/lib/api";
import { Downloads } from "./Downloads";
import { Markdown } from "./Markdown";
import { ModeSwitch } from "./ModeSwitch";
import { StudyPanel } from "./StudyPanel";

const message = (e: unknown) =>
  e instanceof ApiError ? e.detail : "Something went wrong. Try again.";

interface Props {
  id: string;
  source: Source | undefined;
  onChanged: (c: Partial<Conversation>) => void;
  onNewChat: () => void;
}

export function Chat({ id, source, onChanged, onNewChat }: Props) {
  const [chat, setChat] = useState<ConversationDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const busy = working !== "";

  const load = useCallback(() => {
    setError("");
    getConversation(id)
      .then(setChat)
      .catch((e) => setError(message(e)));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat?.messages.length, working]);

  async function run(label: string, task: () => Promise<void>) {
    setWorking(label);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(message(e));
    } finally {
      setWorking("");
    }
  }

  function send(text = draft) {
    const content = text.trim();
    if (!chat || !content || busy) return;
    // Show the message at once; put it back in the box if sending fails.
    setPending(content);
    setDraft("");
    void run("Thinking", async () => {
      try {
        const turn = await sendMessage(chat.id, content);
        setChat({
          ...chat,
          rolling_summary: turn.rolling_summary,
          messages: [...chat.messages, turn.user_message, turn.assistant_message],
        });
        setFallback(turn.fallback_used);
        if (turn.artifact) setArtifact(turn.artifact);
        if (!chat.messages.length) {
          await renameChat(chat.id, content.slice(0, 60))
            .then(onChanged)
            .catch(() => undefined);
        }
      } catch (e) {
        setDraft(content);
        throw e;
      } finally {
        setPending("");
      }
    });
  }

  const make = (kind: "quiz" | "flashcards") =>
    void run(kind === "quiz" ? "Writing your quiz" : "Making flashcards", async () => {
      if (source) setArtifact(await makeArtifact(source.id, kind));
    });
  const changeMode = (mode: ChatMode) =>
    void run("Switching", async () => {
      if (!chat) return;
      await setMode(chat.id, mode);
      setChat({ ...chat, mode });
    });
  const chip =
    "rounded-full border border-border px-3 py-1 text-sm hover:bg-card disabled:opacity-50";

  return (
    <div className="relative flex min-h-0 flex-1">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 px-4 pb-2">
          <h1 className="mr-auto truncate font-semibold">{source?.title ?? "Chat"}</h1>
          {chat && <Downloads target={{ conversation_id: chat.id }} />}
          <button className={chip} disabled={!source} onClick={onNewChat}>
            New chat on these notes
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-6 py-4">
            {source?.digest_json && (
              <details className="rounded-xl bg-card p-3">
                <summary>Summary of your notes</summary>
                <p>{source.digest_json.overall_summary}</p>
              </details>
            )}
            {chat && !chat.messages.length && !pending && (
              <div className="py-10 text-center">
                <p className="text-2xl">Your notes are ready. Where shall we start?</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {["Summarise the key ideas", "Explain the hardest part simply"].map((t) => (
                    <button key={t} className={chip} onClick={() => send(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chat?.messages.map((m) =>
              m.role === "user" ? (
                <p
                  key={m.id}
                  className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-card px-4 py-2"
                >
                  {m.content}
                </p>
              ) : (
                <article key={m.id}>
                  <Markdown text={m.content} />
                </article>
              ),
            )}
            {pending && (
              <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-card px-4 py-2">
                {pending}
              </p>
            )}
            {busy && (
              <p role="status" className="animate-pulse text-muted-foreground">
                {working}…
              </p>
            )}
            <div ref={end} />
          </div>
        </div>
        <footer className="px-4 pb-4">
          <div className="mx-auto max-w-3xl">
            {fallback && (
              <p role="status" className="mb-2 text-sm">
                The AI was unavailable, so this is a fallback reply.
              </p>
            )}
            {error && (
              <p role="alert" className="form-error mb-2">
                {error}{" "}
                {!chat && (
                  <button className="underline" onClick={load}>
                    Try again
                  </button>
                )}
              </p>
            )}
            <div className="rounded-3xl border border-input bg-card p-3 shadow-sm focus-within:border-primary">
              <textarea
                aria-label="Message"
                rows={2}
                maxLength={4000}
                value={draft}
                autoFocus
                placeholder={
                  chat?.mode === "feynman"
                    ? "Explain an idea in your own words"
                    : "Ask about your notes"
                }
                className="w-full resize-none bg-transparent px-1 outline-none"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <ModeSwitch
                  mode={chat?.mode ?? "tutor"}
                  disabled={busy || !chat}
                  onChange={changeMode}
                />
                <button className={chip} disabled={busy || !source} onClick={() => make("quiz")}>
                  Quiz
                </button>
                <button
                  className={chip}
                  disabled={busy || !source}
                  onClick={() => make("flashcards")}
                >
                  Flashcards
                </button>
                <button
                  aria-label="Send"
                  disabled={busy || !chat || !draft.trim()}
                  onClick={() => send()}
                  className="ml-auto rounded-full bg-primary p-2 text-primary-foreground disabled:opacity-40"
                >
                  <ArrowUp size={18} />
                </button>
              </div>
            </div>
          </div>
        </footer>
      </section>
      {artifact && (
        <StudyPanel key={artifact.id} artifact={artifact} onClose={() => setArtifact(null)} />
      )}
    </div>
  );
}
