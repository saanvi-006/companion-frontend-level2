import type { ChatMode } from "@/lib/api";

export function ModeSwitch({
  mode,
  onChange,
  disabled,
}: {
  mode: ChatMode;
  onChange: (m: ChatMode) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Study mode"
      className="inline-flex shrink-0 gap-1 rounded-lg border border-border bg-background p-1"
    >
      {(["tutor", "feynman"] as const).map((m) => (
        <button
          key={m}
          type="button"
          disabled={disabled}
          aria-pressed={mode === m}
          onClick={() => onChange(m)}
          className="cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-200 ease-out active:scale-95 aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-xs disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-sm"
        >
          {m === "tutor" ? "Tutor" : "Feynman Coach"}
        </button>
      ))}
    </div>
  );
}
