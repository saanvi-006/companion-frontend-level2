import { useEffect, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { deleteArtifact, listArtifacts, type Artifact, type Source } from "@/lib/api";
import { removeArtifactProgress } from "@/lib/study-storage";
import { ConfirmDialog } from "./ConfirmDialog";
import { Downloads } from "./Downloads";
import { StudyPanel } from "./StudyPanel";

interface Props {
  menuButton?: ReactNode;
  sources: Source[];
  onStudy: (s: Source) => void;
  onDelete: (s: Source) => void;
}

export function Library({ menuButton, sources, onStudy, onDelete }: Props) {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [open, setOpen] = useState<Artifact | null>(null);
  const [doomed, setDoomed] = useState<Artifact | null>(null);
  const [error, setError] = useState("");
  const fail = () => setError("Couldn’t reach your library. Try again.");
  useEffect(() => {
    listArtifacts().then(setItems).catch(fail);
  }, [sources.length]);
  const row =
    "flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 sm:flex-nowrap";

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:px-4">
        {menuButton}
        <h1 className="truncate text-sm font-semibold sm:text-base">Library</h1>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <section className="flex-1 overflow-y-auto px-3 sm:px-4">
          <div className="view-enter mx-auto max-w-3xl space-y-3 py-5">
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Quizzes and flashcards
            </h2>
            {items?.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Make one from any chat with the Quiz or Flashcards button.
              </p>
            )}
            {items?.map((a) => (
              <div key={a.id} className={row}>
                <button
                  type="button"
                  className="min-w-0 flex-1 cursor-pointer break-words text-left font-medium underline-offset-4 hover:underline"
                  onClick={() => setOpen(a)}
                >
                  {a.title}
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <Downloads target={{ artifact_id: a.id }} />
                  <button
                    type="button"
                    aria-label={`Delete ${a.title}`}
                    title={`Delete ${a.title}`}
                    className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
                    onClick={() => setDoomed(a)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            <h2 className="pt-5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Your notes
            </h2>
            {!sources.length && <p className="text-sm text-muted-foreground">Nothing saved yet.</p>}
            {sources.map((s) => (
              <div key={s.id} className={row}>
                <span className="min-w-0 flex-1 break-words font-medium">{s.title}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg border border-border bg-background px-3 py-1 text-xs font-medium transition-colors hover:bg-accent sm:text-sm"
                    onClick={() => onStudy(s)}
                  >
                    Study
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${s.title}`}
                    title={`Delete ${s.title}`}
                    className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-destructive"
                    onClick={() => onDelete(s)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
        {open && (
          <StudyPanel
            key={open.source_id}
            sourceId={open.source_id}
            focus={open}
            onClose={() => {
              setOpen(null);
              listArtifacts().then(setItems).catch(fail);
            }}
          />
        )}
      </div>
      <ConfirmDialog
        open={doomed !== null}
        title={`Delete “${doomed?.title ?? ""}”?`}
        description={`This ${doomed?.artifact_type === "quiz" ? "quiz" : "flashcard set"} will be permanently deleted. This can’t be undone.`}
        confirmLabel="Delete"
        onCancel={() => setDoomed(null)}
        onConfirm={async () => {
          if (!doomed) return;
          const targetId = doomed.id;
          await deleteArtifact(targetId);
          removeArtifactProgress(targetId);
          setItems((list) => list?.filter((x) => x.id !== targetId) ?? null);
          setOpen((current) => (current?.id === targetId ? null : current));
          setDoomed(null);
        }}
      />
    </div>
  );
}
