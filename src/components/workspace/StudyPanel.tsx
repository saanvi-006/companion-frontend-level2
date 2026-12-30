import { useState } from "react";
import { X } from "lucide-react";
import type { Artifact, Card, Question } from "@/lib/api";
import { Downloads } from "./Downloads";

const same = (option: string, index: number, answer: string) => {
  const a = answer.trim().toLowerCase();
  return option.trim().toLowerCase() === a || a === "abcdef"[index];
};

function Quiz({ questions }: { questions: Question[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const score = Object.entries(picked).filter(([q, o]) => {
    const item = questions[Number(q)]!;
    return same(item.options[o] ?? "", o, item.correct_answer);
  }).length;
  return (
    <ol className="space-y-6">
      <li className="text-sm text-muted-foreground">
        Score: {score} of {questions.length}
      </li>
      {questions.map((q, i) => (
        <li key={i} className="space-y-2">
          <p className="font-medium">
            {i + 1}. {q.question}
          </p>
          {q.question_type === "short_answer" ? (
            <details>
              <summary>Reveal answer</summary>
              <p>{q.correct_answer}</p>
              <p className="text-sm">{q.explanation}</p>
            </details>
          ) : (
            <>
              {q.options.map((option, o) => {
                const done = picked[i] !== undefined;
                const right = same(option, o, q.correct_answer);
                return (
                  <button
                    key={o}
                    disabled={done}
                    onClick={() => setPicked({ ...picked, [i]: o })}
                    className={`block w-full rounded-lg border p-2 text-left ${done && right ? "border-primary bg-primary/10" : done && picked[i] === o ? "border-destructive" : "border-border hover:bg-background"}`}
                  >
                    {option} {done && right && "✓"} {done && !right && picked[i] === o && "✗"}
                  </button>
                );
              })}
              {picked[i] !== undefined && (
                <p className="text-sm text-muted-foreground">{q.explanation}</p>
              )}
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

function Flashcards({ cards }: { cards: Card[] }) {
  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false);
  const card = cards[at]!;
  const move = (step: number) => {
    setAt((at + step + cards.length) % cards.length);
    setBack(false);
  };
  return (
    <div
      className="space-y-3"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
    >
      <button
        onClick={() => setBack(!back)}
        className="grid min-h-56 w-full place-items-center rounded-2xl border border-border bg-background p-6 text-lg transition-transform active:scale-95"
      >
        <span>
          {back ? card.back : card.front}
          <span className="mt-4 block text-xs text-muted-foreground">
            {back ? "Answer" : "Click to flip"}
          </span>
        </span>
      </button>
      {card.hint && !back && (
        <details key={at}>
          <summary>Hint</summary>
          {card.hint}
        </details>
      )}
      <div className="flex items-center justify-between">
        <button onClick={() => move(-1)}>Previous</button>
        <span className="text-sm">
          Card {at + 1} of {cards.length}
        </span>
        <button onClick={() => move(1)}>Next</button>
      </div>
    </div>
  );
}

export function StudyPanel({ artifact, onClose }: { artifact: Artifact; onClose: () => void }) {
  const { questions, cards } = artifact.payload_json;
  return (
    <aside className="absolute inset-0 z-10 flex flex-col border-l border-border bg-card lg:static lg:w-[26rem] lg:shrink-0">
      <header className="flex items-center gap-2 border-b border-border p-3">
        <h2 className="mr-auto font-semibold">{artifact.title}</h2>
        <Downloads target={{ artifact_id: artifact.id }} />
        <button aria-label="Close panel" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        {questions?.length ? (
          <Quiz questions={questions} />
        ) : cards?.length ? (
          <Flashcards cards={cards} />
        ) : (
          <p>Nothing to show.</p>
        )}
      </div>
    </aside>
  );
}
