import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp, CheckSquare, Layers3, SquarePen } from "lucide-react";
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
import { readChatDraft, saveChatDraft } from "@/lib/study-storage";
import { Downloads } from "./Downloads";
import { Markdown } from "./Markdown";
import { ModeSwitch } from "./ModeSwitch";
import { StudyPanel } from "./StudyPanel";

const message = (e: unknown) =>
  e instanceof ApiError ? e.detail : "Something went wrong. Try again.";

interface Props {
  id: string;
  source: Source | undefined;
  menuButton?: ReactNode;
  onChanged: (c: Partial<Conversation>) => void;
  onNewChat: () => void;
}

export function Chat({ id, source, menuButton, onChanged, onNewChat }: Props) {
  const [chat, setChat] = useState<ConversationDetail | null>(null);
  const [draft, setDraft] = useState(() => readChatDraft(id));
  const [pending, setPending] = useState("");
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [panel, setPanel] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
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
    saveChatDraft(id, draft);
  }, [id, draft]);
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
        if (turn.artifact) {
          setArtifact(turn.artifact);
          setPanel(true);
        }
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
      if (!source) return;
      setArtifact(await makeArtifact(source.id, kind));
      setPanel(true);
    });
  const changeMode = (mode: ChatMode) =>
    void run("Switching", async () => {
      if (!chat) return;
      await setMode(chat.id, mode);
      setChat({ ...chat, mode });
    });
  const headerAction =
    "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 aria-expanded:border-primary aria-expanded:bg-accent aria-pressed:border-primary aria-pressed:bg-accent sm:text-sm";
  const chip =
    "cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-xs font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";

  return (
    <div className="relative flex min-h-0 flex-1">
      <section className="@container flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-background px-3 py-2 @md:flex-nowrap sm:px-4">
          <div className="flex min-w-0 basis-full items-center gap-2 @md:flex-1 @md:basis-auto">
            {menuButton}
            <h1 className="min-w-0 truncate text-sm font-semibold sm:text-base">
              {source?.title ?? "Chat"}
            </h1>
          </div>
          <div className="flex w-full flex-wrap items-center gap-1.5 @md:w-auto @md:shrink-0 @md:flex-nowrap @md:justify-end">
            {picked !== null ? (
              <>
                <span className="mr-auto text-xs font-medium text-muted-foreground @md:mr-1 sm:text-sm">
                  {picked.length} selected
                </span>
                {chat && (
                  <Downloads
                    target={{ conversation_id: chat.id, message_ids: picked }}
                    disabled={!picked.length}
                  />
                )}
                <button
                  type="button"
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:text-sm"
                  onClick={() => setPicked(null)}
                >
                  Done
                </button>
              </>
            ) : (
              <>
                {chat && <Downloads target={{ conversation_id: chat.id }} />}
                <button
                  type="button"
                  className={headerAction}
                  aria-label="Select messages"
                  title="Select messages"
                  aria-pressed={false}
                  disabled={!chat?.messages.length}
                  onClick={() => setPicked([])}
                >
                  <CheckSquare size={14} aria-hidden="true" />
                  <span className="hidden @xl:inline">Select</span>
                </button>
                <button
                  type="button"
                  className={headerAction}
                  aria-label="Quiz & Flashcards"
                  title="Quiz & Flashcards"
                  disabled={!source}
                  aria-expanded={panel}
                  onClick={() => setPanel(!panel)}
                >
                  <Layers3 size={14} aria-hidden="true" />
                  <span className="hidden @xl:inline">Quiz &amp; Flashcards</span>
                </button>
                <button
                  type="button"
                  className={headerAction}
                  aria-label="New chat on these notes"
                  title="New chat on these notes"
                  disabled={!source}
                  onClick={onNewChat}
                >
                  <SquarePen size={14} aria-hidden="true" />
                  <span className="hidden @2xl:inline">New chat</span>
                </button>
              </>
            )}
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-3 sm:px-4" aria-live="polite">
          <div className="view-enter mx-auto max-w-3xl space-y-6 py-4">
            {source?.digest_json && (
              <details className="rounded-xl border border-border bg-card p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Summary of your notes
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  {source.digest_json.overall_summary}
                </p>
              </details>
            )}
            {chat && !chat.messages.length && !pending && (
              <div className="py-10 text-center">
                <p className="text-xl font-medium sm:text-2xl">
                  Your notes are ready. Where shall we start?
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {["Summarise the key ideas", "Explain the hardest part simply"].map((t) => (
                    <button key={t} type="button" className={chip} onClick={() => send(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chat?.rolling_summary && (
              <details className="rounded-xl border border-border bg-card p-3">
                <summary className="cursor-pointer text-sm font-medium">Session summary</summary>
                <p className="mt-2 text-sm text-muted-foreground">{chat.rolling_summary}</p>
              </details>
            )}
            {chat?.messages.map((m) => (
              <div key={m.id} className="message-enter flex items-start gap-2">
                {picked && (
                  <input
                    id={`select-msg-${m.id}`}
                    name={`select_msg_${m.id}`}
                    type="checkbox"
                    aria-label="Select message"
                    className="mt-3 shrink-0 accent-primary"
                    checked={picked.includes(m.id)}
                    onChange={() =>
                      setPicked(
                        picked.includes(m.id)
                          ? picked.filter((x) => x !== m.id)
                          : [...picked, m.id],
                      )
                    }
                  />
                )}
                {m.role === "user" ? (
                  <p className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-card px-4 py-2 sm:max-w-[85%]">
                    {m.content}
                  </p>
                ) : (
                  <article className="min-w-0 flex-1">
                    <Markdown text={m.content} />
                  </article>
                )}
              </div>
            ))}
            {pending && (
              <p className="message-enter ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-card px-4 py-2 sm:max-w-[85%]">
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
        <footer className="px-3 pb-3 pt-2 sm:px-4 sm:pb-4">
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
                  <button type="button" className="underline" onClick={load}>
                    Try again
                  </button>
                )}
              </p>
            )}
            <div className="rounded-2xl border border-input bg-card p-2.5 shadow-sm focus-within:border-primary sm:rounded-3xl sm:p-3">
              <textarea
                id="chat-message"
                name="message"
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
                className="w-full min-w-0 resize-none bg-transparent px-1 outline-none"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <ModeSwitch
                  mode={chat?.mode ?? "tutor"}
                  disabled={busy || !chat}
                  onChange={changeMode}
                />
                <button
                  type="button"
                  className={chip}
                  disabled={busy || !source}
                  onClick={() => make("quiz")}
                >
                  Quiz
                </button>
                <button
                  type="button"
                  className={chip}
                  disabled={busy || !source}
                  onClick={() => make("flashcards")}
                >
                  Flashcards
                </button>
                <button
                  type="button"
                  aria-label="Send"
                  disabled={busy || !chat || !draft.trim()}
                  onClick={() => send()}
                  className="ml-auto shrink-0 cursor-pointer rounded-full bg-primary p-2 text-primary-foreground transition-all duration-200 ease-out hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp size={18} />
                </button>
              </div>
            </div>
          </div>
        </footer>
      </section>
      {panel && source && (
        <StudyPanel sourceId={source.id} focus={artifact} onClose={() => setPanel(false)} />
      )}
    </div>
  );
}
