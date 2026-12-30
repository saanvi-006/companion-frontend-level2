import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Chat } from "@/components/workspace/Chat";
import { NewSession } from "@/components/workspace/NewSession";
import { StudyPanel } from "@/components/workspace/StudyPanel";
import { clearAllStudyStorage } from "@/lib/study-storage";
import * as api from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    listArtifacts: vi.fn(),
    deleteArtifact: vi.fn(),
    makeArtifact: vi.fn(),
    getConversation: vi.fn(),
    sendMessage: vi.fn(),
    setMode: vi.fn(),
    renameChat: vi.fn(),
    createSource: vi.fn(),
    createConversation: vi.fn(),
  };
});

const SOURCE: api.Source = {
  id: "src-1",
  title: "Biology",
  source_type: "text",
  estimated_tokens: 100,
  strategy: "rag",
  digest_json: null,
};

const QUIZ: api.Artifact = {
  id: "quiz-1",
  source_id: "src-1",
  artifact_type: "quiz",
  title: "Cell Quiz",
  payload_json: {
    questions: [
      {
        question: "Powerhouse of the cell?",
        question_type: "mcq",
        options: ["Mitochondria", "Ribosome"],
        correct_answer: "Mitochondria",
        explanation: "Mitochondria make ATP.",
      },
    ],
  },
};

const DECK: api.Artifact = {
  id: "deck-1",
  source_id: "src-1",
  artifact_type: "flashcards",
  title: "Cell Cards",
  payload_json: {
    cards: [
      { front: "ATP", back: "Energy currency", hint: "Three phosphates" },
      { front: "Nucleus", back: "Stores DNA", hint: "Control center" },
      { front: "Ribosome", back: "Builds proteins", hint: "Translates mRNA" },
    ],
  },
};

describe("Study persistence, focus mode, flashcards, and drafts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.mocked(api.listArtifacts).mockResolvedValue([QUIZ, DECK]);
    vi.mocked(api.renameChat).mockImplementation(async (convId, title) => ({
      id: convId,
      source_id: "src-1",
      title,
      mode: "tutor",
      rolling_summary: "",
      updated_at: "2026-12-30T10:00:00Z",
    }));
    vi.mocked(api.getConversation).mockImplementation(async (convId) => ({
      id: convId,
      source_id: "src-1",
      title: `Chat ${convId}`,
      mode: "tutor",
      rolling_summary: "",
      updated_at: "2026-12-30T10:00:00Z",
      messages: [],
    }));
  });

  it("preserves quiz answers and flashcard progress across tab switches and remounts", async () => {
    const view = render(<StudyPanel sourceId="src-1" focus={QUIZ} onClose={vi.fn()} />);

    // Answer quiz question 1.
    fireEvent.click(await screen.findByRole("button", { name: "Mitochondria" }));
    expect(screen.getByText("Score: 1 of 1")).toBeInTheDocument();

    // Switch to flashcards, advance to Card 2, flip it.
    fireEvent.click(screen.getByRole("button", { name: "Cards 1" }));
    expect(await screen.findByText("Card 1 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Card 2 of 3")).toBeInTheDocument();
    const cardBtn = screen.getByRole("button", { name: /Nucleus/i });
    fireEvent.click(cardBtn);
    expect(cardBtn).toHaveAttribute("aria-pressed", "true");
    expect(cardBtn.querySelector(".flashcard-inner")).toHaveAttribute("data-flipped", "true");

    // Switch back to quiz — score and disabled state remain preserved (tabs numbered per type).
    fireEvent.click(screen.getByRole("button", { name: "Quiz 1" }));
    expect(await screen.findByText("Score: 1 of 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mitochondria/i })).toBeDisabled();

    // Unmount and remount — both quiz and flashcard progress survive.
    view.unmount();
    render(<StudyPanel sourceId="src-1" focus={DECK} onClose={vi.fn()} />);
    expect(await screen.findByText("Card 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Stores DNA/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Reset quiz score clears saved state.
    fireEvent.click(screen.getByRole("button", { name: "Quiz 1" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reset" }));
    expect(screen.getByText("Score: 0 of 1")).toBeInTheDocument();
  });

  it("supports reverse mode, shuffle/reset order, deck overview, and expand toggle with Escape", async () => {
    render(<StudyPanel sourceId="src-1" focus={DECK} onClose={vi.fn()} />);
    await screen.findByText("Card 1 of 3");

    // Expand / Escape collapse.
    const expandBtn = screen.getByRole("button", { name: "Expand panel" });
    fireEvent.click(expandBtn);
    expect(screen.getByRole("button", { name: "Collapse panel" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const panel = screen.getByRole("complementary", { name: "Quiz and flashcards panel" });
    expect(panel.className).toContain("inset-0 z-40");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Expand panel" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // Reverse mode swaps prompt and answer.
    fireEvent.click(screen.getByRole("button", { name: "Swap sides" }));
    expect(screen.getByRole("button", { name: "Reversed" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const flippedCard = screen.getByRole("button", { name: /Energy currency/i });
    expect(flippedCard.querySelector(".flashcard-front")).toHaveTextContent("Energy currency");
    expect(flippedCard.querySelector(".flashcard-back")).toHaveTextContent("ATP");

    // Shuffle and reset order.
    fireEvent.click(screen.getByRole("button", { name: "Shuffle" }));
    expect(screen.getByText(/Shuffled/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset order" }));
    expect(screen.queryByText(/Shuffled/)).not.toBeInTheDocument();

    // Deck overview lists all cards and jumping switches back to Card view.
    fireEvent.click(screen.getByRole("button", { name: "View all cards" }));
    const list = screen.getByRole("list", { name: "All flashcards" });
    expect(list.querySelectorAll("li")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /Card 3/i }));
    expect(screen.queryByRole("list", { name: "All flashcards" })).not.toBeInTheDocument();
    expect(screen.getByText("Card 3 of 3")).toBeInTheDocument();
  });

  it("persists unsent chat drafts per chat id and clears them after sending", async () => {
    vi.mocked(api.sendMessage).mockResolvedValue({
      user_message: { id: "m1", role: "user", mode: "tutor", content: "Explain ATP" },
      assistant_message: {
        id: "m2",
        role: "assistant",
        mode: "tutor",
        content: "ATP stores energy.",
      },
      fallback_used: false,
      rolling_summary: "",
      artifact: null,
    });

    const first = render(
      <Chat
        id="chat-a"
        source={SOURCE}
        linkedSources={[SOURCE]}
        onChanged={vi.fn()}
        onNewChat={vi.fn()}
      />,
    );
    const boxA = await screen.findByLabelText("Message");
    fireEvent.change(boxA, { target: { value: "Explain ATP" } });
    first.unmount();

    // Switching to another chat has its own clean draft.
    const second = render(
      <Chat
        id="chat-b"
        source={SOURCE}
        linkedSources={[SOURCE]}
        onChanged={vi.fn()}
        onNewChat={vi.fn()}
      />,
    );
    expect(await screen.findByLabelText("Message")).toHaveValue("");
    second.unmount();

    // Returning to chat A restores its draft and sending clears it.
    render(
      <Chat
        id="chat-a"
        source={SOURCE}
        linkedSources={[SOURCE]}
        onChanged={vi.fn()}
        onNewChat={vi.fn()}
      />,
    );
    const restored = await screen.findByLabelText("Message");
    await waitFor(() => expect(screen.getByRole("button", { name: "Send" })).toBeEnabled());
    expect(restored).toHaveValue("Explain ATP");

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledWith("chat-a", "Explain ATP"));
    expect(screen.getByLabelText("Message")).toHaveValue("");
    expect(window.localStorage.getItem("sc_chat_drafts")).toBe("{}");
  });

  it("persists new session draft title, text, and mode until created", async () => {
    vi.mocked(api.createSource).mockResolvedValue(SOURCE);
    vi.mocked(api.createConversation).mockResolvedValue({
      id: "chat-new",
      source_id: "src-1",
      title: "",
      mode: "feynman",
      rolling_summary: "",
      updated_at: "2026-12-30T10:00:00Z",
    });
    const onCreated = vi.fn();

    const first = render(<NewSession name="Alex" onCreated={onCreated} />);
    fireEvent.click(screen.getByRole("button", { name: "Paste notes" }));
    fireEvent.change(screen.getByLabelText("Title (optional)"), { target: { value: "Chapter 2" } });
    fireEvent.change(screen.getByLabelText("Study text"), { target: { value: "Mitochondria..." } });
    fireEvent.click(screen.getByRole("button", { name: "Feynman Coach" }));
    first.unmount();

    render(<NewSession name="Alex" onCreated={onCreated} />);
    expect(screen.getByLabelText("Title (optional)")).toHaveValue("Chapter 2");
    expect(screen.getByLabelText("Study text")).toHaveValue("Mitochondria...");
    expect(screen.getByRole("button", { name: "Feynman Coach" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Start studying" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem("sc_new_session_draft")).toBeNull();
  });

  it("allows free typing in the count input and clamps to 2-12 on blur and generate", async () => {
    vi.mocked(api.makeArtifact).mockResolvedValue(QUIZ);
    render(<StudyPanel sourceId="src-1" focus={QUIZ} onClose={vi.fn()} />);

    const countInput = await screen.findByLabelText("Number of items");
    expect(countInput).toHaveAttribute("min", "2");
    expect(countInput).toHaveAttribute("max", "12");

    // Backspacing to empty does not snap immediately while typing.
    fireEvent.change(countInput, { target: { value: "" } });
    expect(countInput).toHaveValue(null);

    // Typing "12" works cleanly and stays 12.
    fireEvent.change(countInput, { target: { value: "12" } });
    expect(countInput).toHaveValue(12);
    fireEvent.click(screen.getByRole("button", { name: "New quiz" }));
    await waitFor(() => expect(api.makeArtifact).toHaveBeenCalledWith("src-1", "quiz", 12, ""));

    // Entering "1" clamps to 2 on blur/generate to match backend ge=2.
    fireEvent.change(countInput, { target: { value: "1" } });
    fireEvent.blur(countInput);
    expect(countInput).toHaveValue(2);
  });

  it("clears all study and preference keys including stale sc_prefs", () => {
    for (const key of [
      "sc_quiz_progress",
      "sc_flashcard_progress",
      "sc_chat_drafts",
      "sc_new_session_draft",
      "sc_preferences",
      "sc_prefs",
    ]) {
      window.localStorage.setItem(key, "{}");
    }
    clearAllStudyStorage();
    for (const key of [
      "sc_quiz_progress",
      "sc_flashcard_progress",
      "sc_chat_drafts",
      "sc_new_session_draft",
      "sc_preferences",
      "sc_prefs",
    ]) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
  });
});
