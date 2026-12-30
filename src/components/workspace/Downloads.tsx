import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import { ApiError, exportFile } from "@/lib/api";

const FORMATS = [
  { value: "md", label: "Markdown (.md)" },
  { value: "pdf", label: "PDF (.pdf)" },
  { value: "docx", label: "Word (.docx)" },
] as const;

interface Props {
  target: Parameters<typeof exportFile>[1];
  disabled?: boolean;
  label?: string;
}

export function Downloads({ target, disabled = false, label = "Export As…" }: Props) {
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"left" | "right">("right");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggleMenu() {
    if (disabled || exporting) return;
    if (!open) {
      const rect = triggerRef.current?.getBoundingClientRect();
      setAlign(rect && rect.right < 192 ? "left" : "right");
      setError("");
    }
    setOpen((prev) => !prev);
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(current + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(current - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  function choose(format: (typeof FORMATS)[number]["value"]) {
    setOpen(false);
    setError("");
    setExporting(true);
    exportFile(format, target)
      .catch((caught: unknown) =>
        setError(caught instanceof ApiError && caught.detail ? caught.detail : "Download failed"),
      )
      .finally(() => setExporting(false));
  }

  return (
    <div ref={rootRef} className="relative inline-flex shrink-0 items-center">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || exporting}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggleMenu}
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
      >
        {exporting ? (
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
        ) : (
          <Download size={14} aria-hidden="true" />
        )}
        <span>{exporting ? "Exporting…" : label}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`text-muted-foreground transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Export format"
          onKeyDown={handleMenuKeyDown}
          className={`menu-pop absolute top-full z-40 mt-1.5 min-w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg ${align === "left" ? "left-0 origin-top-left" : "right-0 origin-top-right"}`}
        >
          {FORMATS.map(({ value, label: optionLabel }, index) => (
            <button
              key={value}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              type="button"
              role="menuitem"
              onClick={() => choose(value)}
              className="flex w-full cursor-pointer items-center rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none"
            >
              {optionLabel}
            </button>
          ))}
        </div>
      )}

      {error && (
        <span
          role="alert"
          className={`view-enter absolute top-full z-30 mt-1 w-max max-w-xs break-words rounded-md border border-destructive/30 bg-popover px-2.5 py-1.5 text-xs text-destructive shadow-sm ${align === "left" ? "left-0" : "right-0"}`}
        >
          {error}
        </span>
      )}
    </div>
  );
}
