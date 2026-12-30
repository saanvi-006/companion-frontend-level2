import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "@/components/workspace/ConfirmDialog";
import { ApiError } from "@/lib/api";

describe("ConfirmDialog", () => {
  it("cancels without running onConfirm", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <ConfirmDialog
        open
        title="Delete “Notes”?"
        description="This can’t be undone."
        confirmLabel="Delete"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("disables buttons while the request runs and blocks Escape dismissal", async () => {
    let resolveConfirm!: () => void;
    const onCancel = vi.fn();
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve;
        }),
    );

    render(
      <ConfirmDialog
        open
        title="Delete item?"
        description="Permanent."
        confirmLabel="Delete item"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete item" }));

    const pendingBtn = await screen.findByRole("button", { name: "Deleting…" });
    expect(pendingBtn).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onCancel).not.toHaveBeenCalled();

    resolveConfirm();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Delete item" })).toBeEnabled();
    });
  });

  it("shows API failure details and stays open", async () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn().mockRejectedValue(new ApiError(500, "Server refused delete."));

    render(
      <ConfirmDialog
        open
        title="Delete item?"
        description="Permanent."
        confirmLabel="Delete item"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete item" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Server refused delete.");
    expect(onCancel).not.toHaveBeenCalled();
  });
});
