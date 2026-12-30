import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Downloads } from "@/components/workspace/Downloads";
import * as api from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    exportFile: vi.fn(),
  };
});

describe("Downloads dropdown", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.exportFile).mockResolvedValue(undefined);
  });

  it("opens the Export As menu, supports keyboard navigation, and exports the chosen format", async () => {
    render(<Downloads target={{ conversation_id: "conv-1" }} />);

    const trigger = screen.getByRole("button", { name: /export as/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    const menu = screen.getByRole("menu", { name: /export format/i });
    const mdItem = screen.getByRole("menuitem", { name: "Markdown (.md)" });
    const pdfItem = screen.getByRole("menuitem", { name: "PDF (.pdf)" });
    const docxItem = screen.getByRole("menuitem", { name: "Word (.docx)" });

    expect(mdItem).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(pdfItem).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(docxItem).toHaveFocus();

    fireEvent.click(pdfItem);

    await waitFor(() => {
      expect(api.exportFile).toHaveBeenCalledWith("pdf", { conversation_id: "conv-1" });
    });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger", () => {
    render(<Downloads target={{ artifact_id: "art-1" }} />);

    const trigger = screen.getByRole("button", { name: /export as/i });
    fireEvent.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("shows the API error detail when the export fails", async () => {
    vi.mocked(api.exportFile).mockRejectedValueOnce(
      new api.ApiError(422, "Select at least one message to export."),
    );
    render(<Downloads target={{ artifact_id: "art-1" }} />);

    fireEvent.click(screen.getByRole("button", { name: /export as/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Word (.docx)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Select at least one message to export.",
    );
  });

  it("falls back to Download failed for unexpected errors", async () => {
    vi.mocked(api.exportFile).mockRejectedValueOnce(new Error("boom"));
    render(<Downloads target={{ artifact_id: "art-1" }} />);

    fireEvent.click(screen.getByRole("button", { name: /export as/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Word (.docx)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Download failed");
  });
});
