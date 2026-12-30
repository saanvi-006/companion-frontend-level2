import { FileText } from "lucide-react";
import type { Citation } from "@/lib/api";

interface Props {
  citations: Citation[] | undefined;
  onSelect: (citation: Citation) => void;
  compact?: boolean;
}

export function Citations({ citations, onSelect, compact = false }: Props) {
  if (!citations?.length) return null;

  return (
    <div
      className={compact ? "space-y-1.5" : "mt-3 border-t border-border/70 pt-2.5"}
      aria-label="Sources cited"
    >
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Sources ({citations.length})
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {citations.map((citation) => {
          const scorePct = Math.round(citation.score * 100);
          const sourceName = citation.filename || citation.source_title;
          return (
            <li key={`${citation.label}-${citation.chunk_id}`}>
              <button
                type="button"
                onClick={() => onSelect(citation)}
                title={`${sourceName} — ${citation.location} (${scorePct}% match)\n${citation.excerpt}`}
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-left text-xs text-foreground transition-colors hover:border-primary hover:bg-accent"
              >
                <span className="shrink-0 rounded bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  {citation.label}
                </span>
                <FileText size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="truncate font-medium">{sourceName}</span>
                {citation.location && (
                  <span className="shrink-0 text-muted-foreground">· {citation.location}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
