import { useState } from "react";
import { Download } from "lucide-react";
import { exportFile } from "@/lib/api";

export function Downloads({ target }: { target: Parameters<typeof exportFile>[1] }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex items-center gap-1 text-sm">
      <Download size={15} aria-hidden="true" />
      {(["pdf", "docx"] as const).map((f) => (
        <button
          key={f}
          className="rounded-md px-2 py-1 hover:bg-card"
          onClick={() => {
            setFailed(false);
            exportFile(f, target).catch(() => setFailed(true));
          }}
        >
          {f === "pdf" ? "PDF" : "Word"}
        </button>
      ))}
      {failed && (
        <span role="alert" className="text-destructive">
          Download failed
        </span>
      )}
    </span>
  );
}
