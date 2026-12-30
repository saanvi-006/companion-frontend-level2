import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ArrowUp, FileText, FileUp, Library as LibraryIcon, X } from "lucide-react";
import {
  ApiError,
  createConversation,
  createSource,
  uploadSource,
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

const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".md", ".markdown", ".txt"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return "Unsupported file type. Upload a PDF, Word (.docx), Markdown (.md), or text (.txt) file.";
  }
  if (file.size === 0) {
    return "That file is empty. Choose a document with readable text.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "File size exceeds the 10 MB upload limit.";
  }
  return null;
}

export function NewSession({
  name,
  menuButton,
  existingCount = 0,
  onOpenLibrary,
  onCreated,
}: {
  name: string;
  menuButton?: ReactNode;
  existingCount?: number;
  onOpenLibrary?: () => void;
  onCreated: (s: Source, c: Conversation) => void;
}) {
  const [initial] = useState(() => readNewSessionDraft());
  const [tab, setTab] = useState<"upload" | "paste">(() => (initial.text ? "paste" : "upload"));
  const [title, setTitle] = useState(initial.title);
  const [text, setText] = useState(initial.text);
  const [mode, setMode] = useState<ChatMode>(initial.mode);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveNewSessionDraft({ title, text, mode });
  }, [title, text, mode]);

  function pickFile(candidate: File | null | undefined) {
    if (!candidate) return;
    const problem = validateFile(candidate);
    if (problem) {
      setError(problem);
      setFile(null);
      return;
    }
    setError("");
    setFile(candidate);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    pickFile(event.dataTransfer.files?.[0]);
  }

  async function startPaste() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setStatusText("Chunking and indexing your notes…");
    setError("");
    try {
      const source = await createSource(title.trim(), text);
      const chat = await createConversation(source.id, mode);
      clearNewSessionDraft();
      setTitle("");
      setText("");
      setMode("tutor");
      onCreated(source, chat);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");
      setBusy(false);
      setStatusText("");
    }
  }

  async function startUpload() {
    if (busy || !file) return;
    setBusy(true);
    setStatusText("Extracting, chunking, and indexing document…");
    setError("");
    try {
      const source = await uploadSource(file, title.trim());
      const chat = await createConversation(source.id, mode);
      clearNewSessionDraft();
      setTitle("");
      setText("");
      setFile(null);
      setMode("tutor");
      onCreated(source, chat);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");
      setBusy(false);
      setStatusText("");
    }
  }

  const canSubmit = tab === "upload" ? Boolean(file) : Boolean(text.trim());
  const tabBtn =
    "flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ease-out aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs sm:text-sm";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center px-3 sm:px-4">{menuButton}</header>
      <section className="flex flex-1 overflow-y-auto px-3 sm:px-4">
        <div className="view-enter m-auto w-full max-w-2xl space-y-4 py-6 pb-10">
          <div className="space-y-1 text-center">
            <h1 className="break-words text-2xl font-medium tracking-tight sm:text-3xl">
              What are we studying, {name}?
            </h1>
            <p className="text-sm text-muted-foreground">
              Upload a document or paste notes — every answer cites the exact passage.
            </p>
          </div>

          <div className="rounded-2xl border border-input bg-card p-3 shadow-sm focus-within:border-primary sm:rounded-3xl sm:p-4">
            <div
              role="group"
              aria-label="Source input type"
              className="mb-3 flex gap-1 rounded-xl border border-border bg-secondary/70 p-1 text-muted-foreground"
            >
              <button
                type="button"
                className={tabBtn}
                aria-pressed={tab === "upload"}
                disabled={busy}
                onClick={() => {
                  setTab("upload");
                  setError("");
                }}
              >
                Upload document
              </button>
              <button
                type="button"
                className={tabBtn}
                aria-pressed={tab === "paste"}
                disabled={busy}
                onClick={() => {
                  setTab("paste");
                  setError("");
                }}
              >
                Paste notes
              </button>
            </div>

            <input
              id="session-title"
              name="title"
              aria-label="Title (optional)"
              placeholder="Title (optional)"
              maxLength={200}
              value={title}
              disabled={busy}
              className="w-full min-w-0 bg-transparent pb-2 font-medium outline-none"
              onChange={(e) => setTitle(e.target.value)}
            />

            {tab === "upload" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!busy) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`mb-2 rounded-2xl border border-dashed p-5 text-center transition-colors sm:p-6 ${
                  dragging
                    ? "border-primary bg-primary/8"
                    : "border-input bg-background/70 hover:border-primary/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="session-file"
                  name="file"
                  type="file"
                  accept=".pdf,.docx,.md,.markdown,.txt"
                  disabled={busy}
                  className="sr-only"
                  onChange={(e) => {
                    pickFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {file ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left">
                    <FileText size={20} className="shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove selected file"
                      disabled={busy}
                      onClick={() => setFile(null)}
                      className="shrink-0 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <span className="mx-auto grid size-10 place-items-center rounded-xl border border-border bg-card text-primary">
                      <FileUp size={20} aria-hidden="true" />
                    </span>
                    <p className="text-sm font-medium text-foreground">
                      Drop your document here, or{" "}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => fileInputRef.current?.click()}
                        className="cursor-pointer font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        browse files
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PDF, Word (.docx), Markdown (.md), or TXT · up to 10 MB
                    </p>
                  </div>
                )}
              </div>
            ) : (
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
                    void startPaste();
                  }
                }}
              />
            )}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ModeSwitch mode={mode} onChange={setMode} disabled={busy} />
              {tab === "paste" && (
                <span className="text-xs text-muted-foreground">
                  about {Math.floor(text.length / 4).toLocaleString()} tokens
                </span>
              )}
              <button
                type="button"
                aria-label="Start studying"
                disabled={busy || !canSubmit}
                onClick={() => void (tab === "upload" ? startUpload() : startPaste())}
                className="ml-auto shrink-0 cursor-pointer rounded-full bg-primary p-2 text-primary-foreground transition-all duration-200 ease-out hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </div>

          {busy && (
            <p role="status" className="animate-pulse text-center text-sm text-muted-foreground">
              {statusText || "Working…"}
            </p>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span>
              {tab === "paste"
                ? "Shift+Enter adds a new line."
                : "Documents are split into chunks and embedded for citation search."}
            </span>
            {existingCount > 0 && onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                <LibraryIcon size={13} aria-hidden="true" />
                Chat across {existingCount} saved {existingCount === 1 ? "source" : "sources"}
              </button>
            )}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Submitted text is sent to the Gemini API, so leave out confidential details.
          </p>
        </div>
      </section>
    </div>
  );
}
