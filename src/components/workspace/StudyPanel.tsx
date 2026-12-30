import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Layers3,
  List,
  Maximize2,
  Minimize2,
  RotateCcw,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import type { Artifact, Card, Citation, Question } from "@/lib/api";
import { ApiError, deleteArtifact, listArtifacts, makeArtifact } from "@/lib/api";
import {
  readFlashcardProgress,
  readQuizProgress,
  removeArtifactProgress,
  saveFlashcardProgress,
  saveQuizProgress,
} from "@/lib/study-storage";
import { Citations } from "./Citations";
import { ConfirmDialog } from "./ConfirmDialog";
import { Downloads } from "./Downloads";

const same = (option: string, index: number, answer: string) => {
  const a = answer.trim().toLowerCase();
  return option.trim().toLowerCase() === a || a === "abcdef"[index];
};

function shuffleIndices(length: number, current: number[] | null): number[] {
  const next = Array.from({ length }, (_, i) => i);
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  const prev = current ?? Array.from({ length }, (_, i) => i);
  if (length > 1 && next.every((val, idx) => val === prev[idx])) {
    [next[0], next[1]] = [next[1]!, next[0]!];
  }
  return next;
}

function Quiz({ artifactId, questions }: { artifactId: string; questions: Question[] }) {
  const [picked, setPicked] = useState<Record<number, number>>(() => readQuizProgress(artifactId));

  useEffect(() => {
    saveQuizProgress(artifactId, picked);
  }, [artifactId, picked]);

  const answered = Object.keys(picked).length;
  const score = Object.entries(picked).filter(([q, o]) => {
    const item = questions[Number(q)];
    return item ? same(item.options[o] ?? "", o, item.correct_answer) : false;
  }).length;

  return (
    <ol className="space-y-6">
      <li className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          Score: {score} of {questions.length}
        </span>
        {answered > 0 && (
          <button
            type="button"
            onClick={() => setPicked({})}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <RotateCcw size={12} aria-hidden="true" /> Reset
          </button>
        )}
      </li>
      {questions.map((q, i) => (
        <li key={i} className="space-y-2">
          <p className="break-words font-medium">
            {i + 1}. {q.question}
          </p>
          {q.question_type === "short_answer" ? (
            <details>
              <summary className="cursor-pointer text-sm font-medium">Reveal answer</summary>
              <p className="mt-1 break-words">{q.correct_answer}</p>
              <p className="break-words text-sm text-muted-foreground">{q.explanation}</p>
            </details>
          ) : (
            <>
              {q.options.map((option, o) => {
                const done = picked[i] !== undefined;
                const right = same(option, o, q.correct_answer);
                return (
                  <button
                    key={o}
                    type="button"
                    disabled={done}
                    onClick={() => setPicked({ ...picked, [i]: o })}
                    className={`block w-full cursor-pointer break-words rounded-lg border p-2.5 text-left text-sm transition-colors disabled:cursor-default ${done && right ? "border-primary bg-primary/10" : done && picked[i] === o ? "border-destructive bg-destructive/10" : "border-border bg-background hover:bg-accent"}`}
                  >
                    {option} {done && right && "✓"} {done && !right && picked[i] === o && "✗"}
                  </button>
                );
              })}
              {picked[i] !== undefined && (
                <p className="view-enter break-words text-sm text-muted-foreground">
                  {q.explanation}
                </p>
              )}
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

function Flashcards({
  artifactId,
  cards,
  expanded,
}: {
  artifactId: string;
  cards: Card[];
  expanded: boolean;
}) {
  const [state, setState] = useState(() => readFlashcardProgress(artifactId, cards.length));
  const [slide, setSlide] = useState<{ dir: "none" | "next" | "prev"; nonce: number }>({
    dir: "none",
    nonce: 0,
  });

  useEffect(() => {
    saveFlashcardProgress(artifactId, state);
  }, [artifactId, state]);

  const deck = state.order ? state.order.map((idx) => cards[idx]!) : cards;
  const safeAt = Math.min(deck.length - 1, Math.max(0, state.at));
  const card = deck[safeAt]!;
  const promptText = state.reversed ? card.back : card.front;
  const answerText = state.reversed ? card.front : card.back;
  const progressPct = ((safeAt + 1) / deck.length) * 100;

  const move = (step: number) => {
    setState((prev) => ({
      ...prev,
      at: (prev.at + step + deck.length) % deck.length,
      back: false,
    }));
    setSlide((prev) => ({ dir: step >= 0 ? "next" : "prev", nonce: prev.nonce + 1 }));
  };

  const toggleReverse = () => {
    setState((prev) => ({ ...prev, reversed: !prev.reversed, back: false }));
  };

  const shuffle = () => {
    setState((prev) => ({
      ...prev,
      order: shuffleIndices(cards.length, prev.order),
      at: 0,
      back: false,
    }));
    setSlide((prev) => ({ dir: "next", nonce: prev.nonce + 1 }));
  };

  const resetOrder = () => {
    setState((prev) => ({ ...prev, order: null, at: 0, back: false }));
    setSlide((prev) => ({ dir: "prev", nonce: prev.nonce + 1 }));
  };

  const jumpTo = (index: number) => {
    setState((prev) => ({ ...prev, at: index, back: false, viewAll: false }));
    setSlide((prev) => ({ dir: "none", nonce: prev.nonce + 1 }));
  };

  const toolBtn =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary";

  return (
    <div
      className="space-y-3"
      onKeyDown={(e) => {
        if (state.viewAll) return;
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={toolBtn}
          aria-pressed={state.reversed}
          title={state.reversed ? "Showing back first" : "Swap front and back"}
          onClick={toggleReverse}
        >
          <ArrowLeftRight size={13} aria-hidden="true" />
          <span>{state.reversed ? "Reversed" : "Swap sides"}</span>
        </button>
        <button
          type="button"
          className={toolBtn}
          title="Shuffle cards"
          disabled={cards.length < 2}
          onClick={shuffle}
        >
          <Shuffle size={13} aria-hidden="true" />
          <span>Shuffle</span>
        </button>
        {state.order !== null && (
          <button
            type="button"
            className={toolBtn}
            title="Restore original order"
            onClick={resetOrder}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset order</span>
          </button>
        )}
        <button
          type="button"
          className={`${toolBtn} ml-auto`}
          aria-pressed={state.viewAll}
          onClick={() => setState((prev) => ({ ...prev, viewAll: !prev.viewAll }))}
        >
          {state.viewAll ? (
            <>
              <Layers3 size={13} aria-hidden="true" />
              <span>Card view</span>
            </>
          ) : (
            <>
              <List size={13} aria-hidden="true" />
              <span>View all cards</span>
            </>
          )}
        </button>
      </div>

      {state.viewAll ? (
        <ul
          aria-label="All flashcards"
          className={`view-enter grid gap-2.5 ${expanded ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}
        >
          {deck.map((item, idx) => {
            const front = state.reversed ? item.back : item.front;
            const back = state.reversed ? item.front : item.back;
            const active = idx === safeAt;
            return (
              <li key={idx}>
                <button
                  type="button"
                  onClick={() => jumpTo(idx)}
                  aria-current={active ? "true" : undefined}
                  className={`flex h-full w-full cursor-pointer flex-col gap-1.5 rounded-xl border bg-background p-3 text-left transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/60 ${active ? "border-primary ring-1 ring-primary/30" : "border-border"}`}
                >
                  <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>Card {idx + 1}</span>
                    {active && <span className="font-medium text-primary">Current</span>}
                  </span>
                  <span className="break-words text-sm font-medium text-foreground">{front}</span>
                  <span className="border-t border-border/70 pt-1.5 break-words text-xs text-muted-foreground">
                    {back}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <div
            key={`${safeAt}-${slide.nonce}`}
            className={`flashcard-scene ${
              slide.dir === "next"
                ? "flashcard-slide-next"
                : slide.dir === "prev"
                  ? "flashcard-slide-prev"
                  : "view-enter"
            }`}
          >
            <button
              type="button"
              aria-pressed={state.back}
              onClick={() => setState((prev) => ({ ...prev, back: !prev.back }))}
              className="flashcard-button w-full cursor-pointer rounded-2xl text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-lg"
            >
              <span className="flashcard-inner" data-flipped={state.back}>
                <span
                  aria-hidden={state.back}
                  className={`flashcard-face flashcard-front rounded-2xl border border-border bg-background p-5 sm:p-6 ${expanded ? "min-h-64 sm:min-h-80" : "min-h-48 sm:min-h-56"}`}
                >
                  <span className="mb-3 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {state.reversed ? "Answer" : "Prompt"}
                  </span>
                  <span className="max-w-full break-words">{promptText}</span>
                  <span className="mt-4 text-xs text-muted-foreground">Click to flip</span>
                </span>
                <span
                  aria-hidden={!state.back}
                  className={`flashcard-face flashcard-back rounded-2xl border border-primary/50 bg-primary/5 p-5 sm:p-6 ${expanded ? "min-h-64 sm:min-h-80" : "min-h-48 sm:min-h-56"}`}
                >
                  <span className="mb-3 rounded-full border border-primary/40 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-primary">
                    {state.reversed ? "Prompt" : "Answer"}
                  </span>
                  <span className="max-w-full break-words">{answerText}</span>
                  <span className="mt-4 text-xs text-muted-foreground">Click to flip back</span>
                </span>
              </span>
            </button>
          </div>

          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {!state.reversed && card.hint && !state.back && (
            <details key={`${safeAt}-${state.order ? "s" : "o"}`} className="text-sm">
              <summary className="cursor-pointer font-medium">Hint</summary>
              <p className="mt-1 break-words text-muted-foreground">{card.hint}</p>
            </details>
          )}

          <div className="flex items-center justify-between gap-2 text-sm">
            <button
              type="button"
              className="cursor-pointer rounded-lg border border-border bg-background px-3 py-1 transition-colors hover:bg-accent active:scale-95"
              onClick={() => move(-1)}
            >
              Previous
            </button>
            <span className="text-center text-xs text-muted-foreground sm:text-sm">
              Card {safeAt + 1} of {deck.length}
              {state.order !== null && " · Shuffled"}
            </span>
            <button
              type="button"
              className="cursor-pointer rounded-lg border border-border bg-background px-3 py-1 transition-colors hover:bg-accent active:scale-95"
              onClick={() => move(1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}

interface Props {
  sourceId: string;
  sourceTitle?: string | undefined;
  focus?: Artifact | null;
  onSelectCitation?: (citation: Citation) => void;
  onClose: () => void;
}

function clampCount(raw: string): number {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return 5;
  return Math.min(12, Math.max(2, n));
}

function tabNumber(list: Artifact[], index: number): number {
  const type = list[index]!.artifact_type;
  return list.slice(index).filter((x) => x.artifact_type === type).length;
}

export function StudyPanel({ sourceId, sourceTitle, focus, onSelectCitation, onClose }: Props) {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [selected, setSelected] = useState(focus?.id ?? "");
  const [countInput, setCountInput] = useState("5");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [doomed, setDoomed] = useState<Artifact | null>(null);
  const [error, setError] = useState("");
  const fail = (e: unknown) =>
    setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");

  useEffect(() => {
    listArtifacts(sourceId).then(setItems).catch(fail);
    if (focus) setSelected(focus.id);
  }, [sourceId, focus]);

  useEffect(() => {
    if (!expanded || doomed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, doomed]);

  const artifact = items?.find((a) => a.id === selected) ?? items?.[0];

  async function generate(kind: "quiz" | "flashcards") {
    const resolvedCount = clampCount(countInput);
    setCountInput(String(resolvedCount));
    setBusy(true);
    setError("");
    try {
      const made = await makeArtifact(sourceId, kind, resolvedCount, topic.trim());
      setItems((list) => [made, ...(list ?? []).filter((x) => x.id !== made.id)]);
      setSelected(made.id);
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  }
  async function remove(a: Artifact) {
    await deleteArtifact(a.id);
    removeArtifactProgress(a.id);
    setItems((list) => list?.filter((x) => x.id !== a.id) ?? null);
    setSelected((current) => (current === a.id ? "" : current));
    setDoomed(null);
  }
  const pill =
    "cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-xs font-medium transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";

  return (
    <>
      {!expanded && (
        <div
          aria-hidden="true"
          className="backdrop-enter fixed inset-0 z-10 hidden bg-foreground/20 sm:block lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        aria-label="Quiz and flashcards panel"
        className={
          expanded
            ? "panel-enter fixed inset-0 z-40 flex flex-col bg-background"
            : "panel-enter fixed inset-0 z-20 flex flex-col border-l border-border bg-card sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[26rem] sm:max-w-full sm:shadow-xl lg:static lg:z-auto lg:w-[22rem] lg:shrink-0 lg:shadow-none xl:w-[26rem]"
        }
      >
        <header className="shrink-0 border-b border-border bg-card p-3">
          <div className={`space-y-2.5 ${expanded ? "mx-auto w-full max-w-3xl" : ""}`}>
            <div className="flex items-center gap-1.5">
              <div className="mr-auto min-w-0">
                <h2 className="text-sm font-semibold sm:text-base">Quiz and flashcards</h2>
                {sourceTitle && (
                  <p className="truncate text-[11px] text-muted-foreground">
                    Scoped to {sourceTitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={expanded ? "Collapse panel" : "Expand panel"}
                title={expanded ? "Exit focus view" : "Expand to full screen"}
                aria-pressed={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="hidden size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground sm:inline-flex"
              >
                {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
              <button
                type="button"
                aria-label="Close panel"
                title="Close panel"
                onClick={onClose}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2">
              <input
                id="study-item-count"
                name="count"
                aria-label="Number of items"
                type="number"
                min={2}
                max={12}
                value={countInput}
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm outline-none focus:border-ring"
                onChange={(e) => setCountInput(e.target.value)}
                onBlur={() => setCountInput(String(clampCount(countInput)))}
              />
              <input
                id="study-topic"
                name="topic"
                aria-label="Topic"
                placeholder="Topic (optional)"
                maxLength={200}
                value={topic}
                className="w-full min-w-0 rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm outline-none focus:border-ring"
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={pill}
                disabled={busy}
                onClick={() => void generate("quiz")}
              >
                New quiz
              </button>
              <button
                type="button"
                className={pill}
                disabled={busy}
                onClick={() => void generate("flashcards")}
              >
                New cards
              </button>
            </div>
            {items && items.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-0.5">
                {items.map((a, i) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`${pill} shrink-0`}
                    aria-pressed={artifact?.id === a.id}
                    onClick={() => setSelected(a.id)}
                  >
                    {a.artifact_type === "quiz" ? "Quiz" : "Cards"} {tabNumber(items, i)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className={`space-y-3 ${expanded ? "mx-auto w-full max-w-3xl py-2" : ""}`}>
            {busy && (
              <p role="status" className="animate-pulse text-sm text-muted-foreground">
                Writing…
              </p>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {items === null && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
            {items?.length === 0 && !busy && (
              <p className="text-sm text-muted-foreground">
                Nothing yet. Make a quiz or cards above.
              </p>
            )}
            {artifact && (
              <div key={artifact.id} className="view-enter space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="min-w-0 flex-1 break-words font-semibold">{artifact.title}</h3>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Downloads target={{ artifact_id: artifact.id }} />
                    <button
                      type="button"
                      aria-label={`Delete ${artifact.title}`}
                      title={`Delete ${artifact.title}`}
                      className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
                      onClick={() => setDoomed(artifact)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                {artifact.payload_json.questions?.length ? (
                  <Quiz artifactId={artifact.id} questions={artifact.payload_json.questions} />
                ) : artifact.payload_json.cards?.length ? (
                  <Flashcards
                    artifactId={artifact.id}
                    cards={artifact.payload_json.cards}
                    expanded={expanded}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Nothing to show.</p>
                )}
                {onSelectCitation && (
                  <Citations citations={artifact.citations} onSelect={onSelectCitation} compact />
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
      <ConfirmDialog
        open={doomed !== null}
        title={`Delete “${doomed?.title ?? ""}”?`}
        description={`This ${doomed?.artifact_type === "quiz" ? "quiz" : "flashcard set"} will be permanently deleted. This can’t be undone.`}
        confirmLabel="Delete"
        onCancel={() => setDoomed(null)}
        onConfirm={async () => {
          if (doomed) await remove(doomed);
        }}
      />
    </>
  );
}
