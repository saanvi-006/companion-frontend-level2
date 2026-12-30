import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, FileUp, Layers, MessageSquarePlus, Trash2 } from "lucide-react";
import {
  ApiError,
  deleteArtifact,
  listArtifacts,
  uploadSource,
  type Artifact,
  type ChatMode,
  type Citation,
  type Source,
} from "@/lib/api";
import { removeArtifactProgress } from "@/lib/study-storage";
import { ChunkViewer } from "./ChunkViewer";
import { ConfirmDialog } from "./ConfirmDialog";
import { Downloads } from "./Downloads";
import { ModeSwitch } from "./ModeSwitch";
import { StudyPanel } from "./StudyPanel";

interface Props {
  menuButton?: ReactNode;
  sources: Source[];
  onStudy: (s: Source) => void;
  onStartMultiChat: (sourceIds: string[], mode: ChatMode) => void;
  onSourceAdded: (s: Source) => void;
  onSourceUpdated: (s: Source) => void;
  onDelete: (s: Source) => void;
}

export function Library({
  menuButton,
  sources,
  onStudy,
  onStartMultiChat,
  onSourceAdded,
  onSourceUpdated,
  onDelete,
}: Props) {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [open, setOpen] = useState<Artifact | null>(null);
  const [chunkTarget, setChunkTarget] = useState<{
    sourceId: string;
    citation?: Citation | null;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [multiMode, setMultiMode] = useState<ChatMode>("tutor");
  const [uploading, setUploading] = useState(false);
  const [doomed, setDoomed] = useState<Artifact | null>(null);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fail = (e?: unknown) =>
    setError(e instanceof ApiError ? e.detail : "Couldn’t reach your library. Try again.");

  useEffect(() => {
    listArtifacts().then(setItems).catch(fail);
  }, [sources.length]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => sources.some((s) => s.id === id)));
  }, [sources]);

  async function handleQuickUpload(file: File | undefined) {
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    try {
      const created = await uploadSource(file);
      onSourceAdded(created);
    } catch (caught) {
      fail(caught);
    } finally {
      setUploading(false);
    }
  }

  const toggleSelect = (sourceId: string) => {
    setSelectedIds((prev) =>
      prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId],
    );
  };

  const activeChunkSource = chunkTarget
    ? (sources.find((s) => s.id === chunkTarget.sourceId) ?? null)
    : null;

  const row =
    "flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-card p-3 sm:flex-nowrap";

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:px-4">
        {menuButton}
        <h1 className="mr-auto truncate text-sm font-semibold sm:text-base">Library</h1>
        <input
          ref={fileInputRef}
          id="library-file-upload"
          name="file"
          type="file"
          accept=".pdf,.docx,.md,.markdown,.txt"
          className="sr-only"
          onChange={(e) => {
            void handleQuickUpload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        >
          <FileUp size={14} aria-hidden="true" />
          <span>{uploading ? "Uploading…" : "Upload doc"}</span>
        </button>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <section className="flex-1 overflow-y-auto px-3 sm:px-4">
          <div className="view-enter mx-auto max-w-3xl space-y-3 py-5">
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}

            {selectedIds.length > 0 && (
              <div className="view-enter sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-popover p-2.5 shadow-md">
                <span className="text-xs font-semibold text-foreground sm:text-sm">
                  {selectedIds.length} {selectedIds.length === 1 ? "document" : "documents"}{" "}
                  selected
                </span>
                <ModeSwitch mode={multiMode} onChange={setMultiMode} />
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent sm:text-sm"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStartMultiChat(selectedIds, multiMode);
                      setSelectedIds([]);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:text-sm"
                  >
                    <MessageSquarePlus size={14} aria-hidden="true" />
                    <span>{selectedIds.length > 1 ? "Start multi-doc chat" : "Start chat"}</span>
                  </button>
                </div>
              </div>
            )}

            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Your documents &amp; notes
            </h2>
            {!sources.length && (
              <p className="text-sm text-muted-foreground">
                Nothing saved yet. Upload a PDF, DOCX, Markdown, or text file above.
              </p>
            )}
            {sources.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <div
                  key={s.id}
                  className={`${row} ${checked ? "border-primary/60 bg-primary/5" : ""}`}
                >
                  <input
                    id={`pick-source-${s.id}`}
                    name={`pick_source_${s.id}`}
                    type="checkbox"
                    aria-label={`Select ${s.title} for multi-document chat`}
                    checked={checked}
                    onChange={() => toggleSelect(s.id)}
                    className="size-4 shrink-0 cursor-pointer accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FileText size={14} className="shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 break-words font-medium">{s.title}</span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-secondary-foreground">
                        {s.source_type}
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      {s.filename && s.filename !== s.title && (
                        <span className="truncate">{s.filename}</span>
                      )}
                      {s.page_count != null && <span>{s.page_count} pages</span>}
                      {s.chunk_count != null && <span>{s.chunk_count} chunks</span>}
                      <span>~{s.estimated_tokens.toLocaleString()} tokens</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(null);
                        setChunkTarget({ sourceId: s.id, citation: null });
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent sm:text-sm"
                    >
                      <Layers size={13} aria-hidden="true" />
                      <span>Chunks</span>
                    </button>
                    <button
                      type="button"
                      className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent sm:text-sm"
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
              );
            })}

            <h2 className="pt-5 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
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
                  onClick={() => {
                    setChunkTarget(null);
                    setOpen(a);
                  }}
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
          </div>
        </section>

        {activeChunkSource && (
          <ChunkViewer
            source={activeChunkSource}
            citation={chunkTarget?.citation ?? null}
            onSourceUpdated={onSourceUpdated}
            onClose={() => setChunkTarget(null)}
          />
        )}
        {open && !activeChunkSource && (
          <StudyPanel
            key={open.source_id}
            sourceId={open.source_id}
            focus={open}
            onSelectCitation={(citation) => {
              setOpen(null);
              setChunkTarget({ sourceId: citation.source_id, citation });
            }}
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
