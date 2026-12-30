import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
  RefreshCw,
  X,
} from "lucide-react";
import {
  ApiError,
  listSourceChunks,
  reindexSource,
  type Chunk,
  type ChunkList,
  type Citation,
  type Source,
} from "@/lib/api";

const PAGE_SIZE = 20;
const SEARCH_BATCH_SIZE = 200;

function formatLocation(
  pageStart?: number | null,
  pageEnd?: number | null,
  heading?: string | null,
) {
  const parts: string[] = [];
  if (pageStart != null) {
    parts.push(
      pageEnd != null && pageEnd !== pageStart ? `p. ${pageStart}–${pageEnd}` : `p. ${pageStart}`,
    );
  }
  if (heading) parts.push(heading);
  return parts.join(" · ");
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function findFallbackMatch(items: Chunk[], citation: Citation): Chunk | undefined {
  const needle = normalizeText(citation.excerpt)
    .replace(/\.{3}$/, "")
    .slice(0, 80);
  if (needle.length >= 16) {
    const byExcerpt = items.find((item) => normalizeText(item.content).includes(needle));
    if (byExcerpt) return byExcerpt;
  }
  if (citation.section_heading) {
    const heading = normalizeText(citation.section_heading);
    const byHeading = items.find(
      (item) => item.section_heading && normalizeText(item.section_heading) === heading,
    );
    if (byHeading) return byHeading;
  }
  return undefined;
}

interface Props {
  source: Source;
  citation?: Citation | null;
  onSourceUpdated?: ((source: Source) => void) | undefined;
  onClose: () => void;
}

export function ChunkViewer({ source, citation = null, onSourceUpdated, onClose }: Props) {
  const [data, setData] = useState<ChunkList | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);
  const [notice, setNotice] = useState("");
  const [staleCitationNote, setStaleCitationNote] = useState("");
  const [resolvedChunkId, setResolvedChunkId] = useState<string | null>(citation?.chunk_id ?? null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [locatingCitationKey, setLocatingCitationKey] = useState<string | null>(null);
  const highlightedRef = useRef<HTMLLIElement | null>(null);
  const focusChunkId = citation?.chunk_id ?? null;
  const citationKey = citation ? `${source.id}:${citation.chunk_id}` : null;

  // Fast batched lookup (up to 200 chunks per request) when jumping from a citation.
  useEffect(() => {
    if (!citation || !citationKey) {
      setResolvedChunkId(null);
      setStaleCitationNote("");
      setLocatingCitationKey(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    setStaleCitationNote("");
    setLocatingCitationKey(citationKey);

    async function locate() {
      let scanOffset = 0;
      let firstPageItems: Chunk[] = [];
      let total = 0;
      let fallbackChunk: Chunk | undefined;
      let fallbackGlobalIndex = -1;

      while (active) {
        const batch = await listSourceChunks(source.id, scanOffset, SEARCH_BATCH_SIZE);
        if (!active) return;
        total = batch.total;
        if (scanOffset === 0) firstPageItems = batch.items.slice(0, PAGE_SIZE);

        const exactIdx = batch.items.findIndex((item) => item.id === citation!.chunk_id);
        if (exactIdx !== -1) {
          const globalIdx = scanOffset + exactIdx;
          const pageStart = Math.floor(globalIdx / PAGE_SIZE) * PAGE_SIZE;
          const sliceStart = pageStart - scanOffset;
          setResolvedChunkId(batch.items[exactIdx]!.id);
          setOffset(pageStart);
          if (sliceStart >= 0 && sliceStart + PAGE_SIZE <= batch.items.length) {
            setData({
              source_id: source.id,
              total,
              offset: pageStart,
              limit: PAGE_SIZE,
              items: batch.items.slice(sliceStart, sliceStart + PAGE_SIZE),
            });
            setLoading(false);
          } else {
            const page = await listSourceChunks(source.id, pageStart, PAGE_SIZE);
            if (!active) return;
            setData(page);
            setLoading(false);
          }
          setLocatingCitationKey(null);
          return;
        }

        if (!fallbackChunk) {
          const candidate = findFallbackMatch(batch.items, citation!);
          if (candidate) {
            fallbackChunk = candidate;
            fallbackGlobalIndex = scanOffset + batch.items.indexOf(candidate);
          }
        }

        if (scanOffset + batch.limit >= batch.total || batch.items.length === 0) break;
        scanOffset += batch.limit;
      }

      if (!active) return;
      if (fallbackChunk && fallbackGlobalIndex >= 0) {
        const pageStart = Math.floor(fallbackGlobalIndex / PAGE_SIZE) * PAGE_SIZE;
        const page = await listSourceChunks(source.id, pageStart, PAGE_SIZE);
        if (!active) return;
        setResolvedChunkId(fallbackChunk.id);
        setOffset(pageStart);
        setData(page);
        setStaleCitationNote(
          "This passage was re-indexed since the reply; highlighted the closest matching chunk.",
        );
      } else {
        setResolvedChunkId(null);
        setOffset(0);
        setData({
          source_id: source.id,
          total,
          offset: 0,
          limit: PAGE_SIZE,
          items: firstPageItems,
        });
        setStaleCitationNote("This citation predates a re-index; showing the saved excerpt above.");
      }
      setLoading(false);
      setLocatingCitationKey(null);
    }

    locate().catch((caught) => {
      if (!active) return;
      setError(caught instanceof ApiError ? caught.detail : "Couldn’t load chunks. Try again.");
      setLoading(false);
      setLocatingCitationKey(null);
    });

    return () => {
      active = false;
    };
  }, [source.id, citation, citationKey]);

  // Normal pagination when not actively locating a citation.
  useEffect(() => {
    if (citation && locatingCitationKey === citationKey) return;
    if (citation && data && data.source_id === source.id && data.offset === offset) return;

    let active = true;
    setLoading(true);
    setError("");
    listSourceChunks(source.id, offset, PAGE_SIZE)
      .then((page) => {
        if (!active) return;
        setData(page);
        setLoading(false);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof ApiError ? caught.detail : "Couldn’t load chunks. Try again.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source.id, offset, citation, citationKey, locatingCitationKey, data]);

  useEffect(() => {
    if (!loading && resolvedChunkId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView?.({ behavior: "smooth", block: "center" });
    }
  }, [loading, data, resolvedChunkId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (expanded) setExpanded(false);
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded, onClose]);

  async function handleReindex() {
    if (reindexing) return;
    setReindexing(true);
    setError("");
    setNotice("");
    try {
      const updated = await reindexSource(source.id);
      onSourceUpdated?.(updated);
      setNotice("Document re-indexed.");
      const refreshed = await listSourceChunks(source.id, offset, PAGE_SIZE);
      setData(refreshed);
      if (focusChunkId && !refreshed.items.some((item) => item.id === focusChunkId)) {
        setStaleCitationNote(
          "Document re-indexed — older citation IDs point to previous chunk versions.",
        );
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.detail : "Re-indexing failed. Try again.");
    } finally {
      setReindexing(false);
    }
  }

  const total = data?.total ?? source.chunk_count ?? 0;
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + PAGE_SIZE, total);
  const canPrev = offset > 0;
  const canNext = offset + PAGE_SIZE < total;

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
        aria-label="Document chunk viewer"
        className={
          expanded
            ? "panel-enter fixed inset-0 z-40 flex flex-col bg-background"
            : "panel-enter fixed inset-0 z-20 flex flex-col border-l border-border bg-card sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[27rem] sm:max-w-full sm:shadow-xl lg:static lg:z-auto lg:w-[24rem] lg:shrink-0 lg:shadow-none xl:w-[28rem]"
        }
      >
        <header className="shrink-0 border-b border-border bg-card p-3">
          <div className={`space-y-2 ${expanded ? "mx-auto w-full max-w-3xl" : ""}`}>
            <div className="flex items-start gap-2">
              <FileText size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold sm:text-base">{source.title}</h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-secondary-foreground">
                    {source.source_type}
                  </span>
                  {source.page_count != null && <span>{source.page_count} pages</span>}
                  <span>· {total} chunks</span>
                  {source.embedding_dim != null && <span>· {source.embedding_dim}d</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleReindex()}
                disabled={reindexing}
                title="Re-index document embeddings"
                aria-label="Re-index document"
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={reindexing ? "animate-spin" : ""}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                aria-label={expanded ? "Collapse chunk viewer" : "Expand chunk viewer"}
                title={expanded ? "Exit focus view" : "Expand to full screen"}
                aria-pressed={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="hidden size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground sm:inline-flex"
              >
                {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                aria-label="Close chunk viewer"
                title="Close chunk viewer"
                onClick={onClose}
                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>
            {notice && (
              <p role="status" className="text-xs font-medium text-primary">
                {notice}
              </p>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className={`space-y-3 ${expanded ? "mx-auto w-full max-w-3xl" : ""}`}>
            {citation && (
              <div className="rounded-xl border border-primary/40 bg-primary/8 p-3 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground">
                    {citation.label}
                  </span>
                  {citation.location && (
                    <span className="font-medium text-foreground">{citation.location}</span>
                  )}
                  <span className="ml-auto text-muted-foreground">
                    {Math.round(citation.score * 100)}% match
                  </span>
                </div>
                <p className="break-words text-xs leading-relaxed text-muted-foreground">
                  {citation.excerpt}
                </p>
                {staleCitationNote && (
                  <p role="status" className="mt-2 text-[11px] font-medium text-foreground/80">
                    {staleCitationNote}
                  </p>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {loading && (
              <p role="status" className="animate-pulse text-sm text-muted-foreground">
                Loading chunks…
              </p>
            )}
            {!loading && data?.items.length === 0 && !error && (
              <p className="text-sm text-muted-foreground">
                No chunks indexed for this source yet.
              </p>
            )}

            {!loading && data && data.items.length > 0 && (
              <ol className="space-y-2.5" aria-label="Document chunks">
                {data.items.map((chunk) => {
                  const isHighlighted = chunk.id === resolvedChunkId;
                  const location = formatLocation(
                    chunk.page_start,
                    chunk.page_end,
                    chunk.section_heading,
                  );
                  return (
                    <li
                      key={chunk.id}
                      ref={isHighlighted ? highlightedRef : undefined}
                      data-highlighted={isHighlighted ? "true" : undefined}
                      className={`rounded-xl border p-3 text-sm transition-colors ${
                        isHighlighted
                          ? "border-primary bg-primary/8 ring-2 ring-primary/25"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          Chunk {chunk.chunk_index + 1}
                        </span>
                        {location && <span>· {location}</span>}
                        <span className="ml-auto">~{chunk.token_estimate} tokens</span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground sm:text-sm">
                        {chunk.content}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        {total > PAGE_SIZE && (
          <footer className="shrink-0 border-t border-border bg-card px-3 py-2.5">
            <div
              className={`flex items-center justify-between gap-2 text-xs sm:text-sm ${expanded ? "mx-auto w-full max-w-3xl" : ""}`}
            >
              <button
                type="button"
                disabled={!canPrev || loading}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={14} aria-hidden="true" /> Prev
              </button>
              <span className="text-muted-foreground">
                {start}–{end} of {total}
              </span>
              <button
                type="button"
                disabled={!canNext || loading}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 font-medium transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </footer>
        )}
      </aside>
    </>
  );
}
