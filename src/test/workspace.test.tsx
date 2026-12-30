import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Library } from "@/components/workspace/Library";
import { StudyPanel } from "@/components/workspace/StudyPanel";
import * as api from "@/lib/api";
import { Route as AppRouteDef } from "@/routes/app";
import { Route as IndexRouteDef } from "@/routes/index";
import { Route as SettingsRouteDef } from "@/routes/settings";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    getStoredToken: vi.fn(),
    getCurrentUser: vi.fn(),
    getSettings: vi.fn(),
    listSources: vi.fn(),
    listChats: vi.fn(),
    getConversation: vi.fn(),
    listArtifacts: vi.fn(),
    deleteSource: vi.fn(),
    deleteChat: vi.fn(),
    deleteArtifact: vi.fn(),
    renameChat: vi.fn(),
  };
});

const USER: api.AuthUser = {
  id: "u-1",
  email: "student@example.com",
  display_name: "Alex",
  created_at: "2026-01-01T00:00:00Z",
};

const SETTINGS: api.Settings = {
  email: "student@example.com",
  display_name: "Alex",
  theme: "light",
  font_family: "system",
  font_size: "md",
  line_spacing: "normal",
  reduce_motion: false,
};

function renderAt(path: string) {
  const queryClient = new QueryClient();
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: IndexRouteDef.options.component!,
  });
  const appRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/app",
    validateSearch: AppRouteDef.options.validateSearch!,
    component: AppRouteDef.options.component!,
  });
  const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings",
    component: SettingsRouteDef.options.component!,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, appRoute, settingsRoute]),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, ...view };
}

describe("Workspace fixes", () => {
  let sourcesDb: api.Source[];
  let chatsDb: api.Conversation[];
  let artifactsDb: api.Artifact[];
  let confirmSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "innerWidth", { writable: true, value: 1280 });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    confirmSpy = vi.spyOn(window, "confirm").mockImplementation(() => {
      throw new Error("window.confirm should not be called");
    });

    sourcesDb = [
      {
        id: "src-1",
        title: "Cell Biology",
        source_type: "text",
        estimated_tokens: 120,
        strategy: "rag",
        digest_json: null,
      },
    ];
    chatsDb = [
      {
        id: "chat-1",
        source_id: "src-1",
        title: "Mitosis notes",
        mode: "tutor",
        rolling_summary: "",
        updated_at: "2026-12-30T10:00:00Z",
      },
    ];
    artifactsDb = [
      {
        id: "art-1",
        source_id: "src-1",
        artifact_type: "quiz",
        title: "Mitosis Quiz",
        payload_json: {
          questions: [
            {
              question: "What divides during mitosis?",
              question_type: "mcq",
              options: ["Nucleus", "Wall"],
              correct_answer: "Nucleus",
              explanation: "Mitosis divides the nucleus.",
            },
          ],
        },
      },
    ];

    vi.mocked(api.getStoredToken).mockReturnValue("token-123");
    vi.mocked(api.getCurrentUser).mockResolvedValue(USER);
    vi.mocked(api.getSettings).mockResolvedValue(SETTINGS);
    vi.mocked(api.listSources).mockImplementation(async () => [...sourcesDb]);
    vi.mocked(api.listChats).mockImplementation(async () => [...chatsDb]);
    vi.mocked(api.listArtifacts).mockImplementation(async (sourceId) =>
      sourceId ? artifactsDb.filter((a) => a.source_id === sourceId) : [...artifactsDb],
    );
    vi.mocked(api.getConversation).mockImplementation(async (convId) => {
      const chat = chatsDb.find((c) => c.id === convId);
      if (!chat) throw new api.ApiError(404, "Conversation not found");
      return { ...chat, messages: [] };
    });
    vi.mocked(api.deleteSource).mockImplementation(async (sourceId) => {
      sourcesDb = sourcesDb.filter((s) => s.id !== sourceId);
      chatsDb = chatsDb.filter((c) => c.source_id !== sourceId);
      artifactsDb = artifactsDb.filter((a) => a.source_id !== sourceId);
      return {};
    });
    vi.mocked(api.deleteChat).mockImplementation(async (chatId) => {
      const exists = chatsDb.some((c) => c.id === chatId);
      if (!exists) throw new api.ApiError(404, "Conversation not found");
      chatsDb = chatsDb.filter((c) => c.id !== chatId);
      return {};
    });
    vi.mocked(api.deleteArtifact).mockImplementation(async (artifactId) => {
      artifactsDb = artifactsDb.filter((a) => a.id !== artifactId);
      return {};
    });
    vi.mocked(api.renameChat).mockImplementation(async (chatId, title) => {
      const idx = chatsDb.findIndex((c) => c.id === chatId);
      if (idx === -1) throw new api.ApiError(404, "Conversation not found");
      chatsDb[idx] = { ...chatsDb[idx]!, title };
      return chatsDb[idx]!;
    });
  });

  afterEach(() => {
    confirmSpy.mockRestore();
  });

  it("deletes a source with a chat and quiz without calling deleteChat or showing an error", async () => {
    const { router } = renderAt("/app?view=chat-1");

    await screen.findByRole("button", { name: "Mitosis notes" });
    fireEvent.click(screen.getByRole("button", { name: "Library" }));

    const deleteSourceBtn = await screen.findByRole("button", { name: "Delete Cell Biology" });
    fireEvent.click(deleteSourceBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(/indexed chunks, quizzes, flashcards, and chats/i);

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(api.deleteSource).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete Cell Biology" }));
    const confirmDialog = await screen.findByRole("dialog");
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Delete source" }));

    await waitFor(() => expect(api.deleteSource).toHaveBeenCalledWith("src-1"));
    expect(api.deleteChat).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mitosis notes" })).not.toBeInTheDocument();
    expect(router.state.location.search).toEqual({ view: "library" });
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("renders signed-in homepage CTA as a button-styled link to /app", async () => {
    renderAt("/");
    const link = await screen.findByRole("link", { name: /open your study space/i });
    expect(link).toHaveAttribute("href", "/app?view=new");
    expect(link.className).toContain("button-primary");
  });

  it("applies the 8-character password requirement only during signup", async () => {
    vi.mocked(api.getStoredToken).mockReturnValue(null);
    renderAt("/");

    fireEvent.click(await screen.findByRole("button", { name: "Log In" }));
    const loginPassword = await screen.findByLabelText("Password");
    expect(loginPassword).not.toHaveAttribute("minlength");
    expect(screen.queryByText("At least 8 characters")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    const signupPassword = await screen.findByLabelText(/^Password/);
    expect(signupPassword).toHaveAttribute("minlength", "8");
    expect(screen.getByText("At least 8 characters")).toBeInTheDocument();
  });

  it("cancels chat deletion without deleting and redirects to new when confirmed", async () => {
    const { router } = renderAt("/app?view=chat-1");
    await screen.findByRole("button", { name: "Mitosis notes" });

    // Confirm chat dialog cancel deletes nothing, then confirm deletes chat without window.confirm.
    fireEvent.click(screen.getByRole("button", { name: "Delete chat Mitosis notes" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(api.deleteChat).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete chat Mitosis notes" }));
    const dialog2 = await screen.findByRole("dialog");
    fireEvent.click(within(dialog2).getByRole("button", { name: "Delete chat" }));

    await waitFor(() => expect(api.deleteChat).toHaveBeenCalledWith("chat-1"));
    await waitFor(() => expect(router.state.location.search).toEqual({ view: "new" }));
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("shows empty search state with Clear search and handles inline rename + reload persistence", async () => {
    const first = renderAt("/app?view=new");
    await screen.findByRole("button", { name: "Mitosis notes" });

    const search = screen.getByLabelText("Search chats");
    fireEvent.change(search, { target: { value: "does-not-exist" } });
    expect(screen.getByText("No matching chats")).toBeInTheDocument();

    const emptyState = screen.getByText("No matching chats").parentElement!;
    fireEvent.click(within(emptyState).getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("button", { name: "Mitosis notes" })).toBeInTheDocument();

    // Reject empty rename.
    fireEvent.click(screen.getByRole("button", { name: "Rename chat Mitosis notes" }));
    const input = screen.getByLabelText("Rename chat");
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent(/can’t be empty/i);
    expect(api.renameChat).not.toHaveBeenCalled();

    // Escape cancels and keeps old name.
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Mitosis notes" })).toBeInTheDocument();

    // Failed save keeps old name and shows error.
    vi.mocked(api.renameChat).mockRejectedValueOnce(new api.ApiError(500, "Rename failed."));
    fireEvent.click(screen.getByRole("button", { name: "Rename chat Mitosis notes" }));
    const failInput = screen.getByLabelText("Rename chat");
    fireEvent.change(failInput, { target: { value: "Broken title" } });
    fireEvent.submit(failInput.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Rename failed.");
    expect(chatsDb[0]!.title).toBe("Mitosis notes");

    // Successful save persists across reload (remount).
    fireEvent.change(failInput, { target: { value: "Cell Division" } });
    fireEvent.submit(failInput.closest("form")!);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cell Division" })).toBeInTheDocument(),
    );
    expect(api.renameChat).toHaveBeenLastCalledWith("chat-1", "Cell Division");

    first.unmount();

    renderAt("/app?view=new");
    expect(await screen.findByRole("button", { name: "Cell Division" })).toBeInTheDocument();
  });

  it("uses ConfirmDialog in Library and StudyPanel without window.confirm", async () => {
    const lib = render(
      <Library
        sources={sourcesDb}
        onStudy={vi.fn()}
        onStartMultiChat={vi.fn()}
        onSourceAdded={vi.fn()}
        onSourceUpdated={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Delete Mitosis Quiz" }));
    const libDialog = await screen.findByRole("dialog");
    fireEvent.click(within(libDialog).getByRole("button", { name: "Cancel" }));
    expect(api.deleteArtifact).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete Mitosis Quiz" }));
    const libDialog2 = await screen.findByRole("dialog");
    fireEvent.click(within(libDialog2).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api.deleteArtifact).toHaveBeenCalledWith("art-1"));
    lib.unmount();

    // Restore artifact and verify StudyPanel dialog cancel + confirm.
    artifactsDb = [
      {
        id: "art-2",
        source_id: "src-1",
        artifact_type: "quiz",
        title: "Meiosis Quiz",
        payload_json: { questions: [] },
      },
    ];
    render(<StudyPanel sourceId="src-1" onClose={vi.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Delete Meiosis Quiz" }));
    const panelDialog = await screen.findByRole("dialog");
    fireEvent.click(within(panelDialog).getByRole("button", { name: "Cancel" }));
    expect(api.deleteArtifact).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Delete Meiosis Quiz" }));
    const panelDialog2 = await screen.findByRole("dialog");
    fireEvent.click(within(panelDialog2).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api.deleteArtifact).toHaveBeenCalledWith("art-2"));
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
