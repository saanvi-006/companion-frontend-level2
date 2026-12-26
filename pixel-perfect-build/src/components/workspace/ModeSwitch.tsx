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
      className="inline-flex gap-1 rounded-lg border border-border p-1"
    >
      {(["tutor", "feynman"] as const).map((m) => (
        <button
          key={m}
          type="button"
          disabled={disabled}
          aria-pressed={mode === m}
          onClick={() => onChange(m)}
          className="rounded-md px-3 py-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {m === "tutor" ? "Tutor" : "Feynman Coach"}
        </button>
      ))}
    </div>
  );
}
