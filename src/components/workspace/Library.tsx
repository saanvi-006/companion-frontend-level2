import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteArtifact, listArtifacts, type Artifact, type Source } from "@/lib/api";
import { Downloads } from "./Downloads";
import { StudyPanel } from "./StudyPanel";

interface Props {
  sources: Source[];
  onStudy: (s: Source) => void;
  onDelete: (s: Source) => void;
}

export function Library({ sources, onStudy, onDelete }: Props) {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [open, setOpen] = useState<Artifact | null>(null);
  const [error, setError] = useState("");
  const fail = () => setError("Couldn’t reach your library. Try again.");
  useEffect(() => {
    listArtifacts().then(setItems).catch(fail);
  }, [sources.length]);
  const row = "flex flex-wrap items-center gap-2 rounded-xl bg-card p-3";

  return (
    <div className="relative flex min-h-0 flex-1">
      <section className="flex-1 overflow-y-auto px-4">
        <div className="mx-auto max-w-3xl space-y-3 py-4">
          <h1 className="text-2xl font-semibold">Library</h1>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <h2 className="font-semibold">Quizzes and flashcards</h2>
          {items?.length === 0 && (
            <p className="text-muted-foreground">
              Make one from any chat with the Quiz or Flashcards button.
            </p>
          )}
          {items?.map((a) => (
            <div key={a.id} className={row}>
              <button
                className="mr-auto text-left underline-offset-4 hover:underline"
                onClick={() => setOpen(a)}
              >
                {a.title}
              </button>
              <Downloads target={{ artifact_id: a.id }} />
              <button
                aria-label={`Delete ${a.title}`}
                onClick={() => {
                  if (window.confirm(`Delete “${a.title}”?`))
                    deleteArtifact(a.id)
                      .then(() => {
                        setItems((list) => list?.filter((x) => x.id !== a.id) ?? null);
                        setOpen(null);
                      })
                      .catch(fail);
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <h2 className="pt-4 font-semibold">Your notes</h2>
          {!sources.length && <p className="text-muted-foreground">Nothing saved yet.</p>}
          {sources.map((s) => (
            <div key={s.id} className={row}>
              <span className="mr-auto">{s.title}</span>
              <button className="text-sm underline" onClick={() => onStudy(s)}>
                Study
              </button>
              <button aria-label={`Delete ${s.title}`} onClick={() => onDelete(s)}>
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </section>
      {open && <StudyPanel key={open.id} artifact={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
