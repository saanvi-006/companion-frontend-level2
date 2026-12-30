import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Chat } from "@/components/workspace/Chat";
import { Library } from "@/components/workspace/Library";
import { NewSession } from "@/components/workspace/NewSession";
import { StudyPanel } from "@/components/workspace/StudyPanel";
import * as api from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    uploadSource: vi.fn(),
    createConversation: vi.fn(),
    listArtifacts: vi.fn(),
    listSourceChunks: vi.fn(),
    reindexSource: vi.fn(),
    getConversation: vi.fn(),
  };
});

const DOC1: api.Source = {
  id: "doc-1",
  title: "Photosynthesis Paper",
  source_type: "pdf",
  filename: "photosynthesis.pdf",
  page_count: 12,
  chunk_count: 25,
  estimated_tokens: 4500,
  strategy: "rag",
  embedding_dim: 768,
  index_status: "ready",
  digest_json: null,
};

const DOC2: api.Source = {
  id: "doc-2",
  title: "Cellular Respiration Notes",
  source_type: "docx",
  filename: "respiration.docx",
  page_count: 4,
  chunk_count: 8,
  estimated_tokens: 1800,
  strategy: "rag",
  embedding_dim: 768,
  index_status: "ready",
  digest_json: null,
};

const CITATION: api.Citation = {
  label: "C1",
  chunk_id: "chunk-21",
  source_id: "doc-1",
  source_title: "Photosynthesis Paper",
  filename: "photosynthesis.pdf",
  page_start: 9,
  page_end: 9,
  section_heading: "Calvin Cycle",
  location: "p. 9 · Calvin Cycle",
  excerpt: "Carbon fixation uses ATP and NADPH inside the stroma.",
  score: 0.88,
};

describe("Level 2 Document RAG features", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.mocked(api.listArtifacts).mockResolvedValue([]);
    vi.mocked(api.listSourceChunks).mockImplementation(
      async (_sourceId, offset = 0, limit = 20) => {
        const allChunks: api.Chunk[] = Array.from({ length: 25 }, (_, i) => ({
          id: i === 20 ? "chunk-21" : `chunk-${i + 1}`,
          source_id: "doc-1",
          chunk_index: i,
          content:
            i === 20
              ? "Carbon fixation uses ATP and NADPH inside the stroma."
              : `Intro chunk text ${i + 1}.`,
          token_estimate: 120,
          page_start: i === 20 ? 9 : 1,
          page_end: i === 20 ? 9 : 1,
          section_heading: i === 20 ? "Calvin Cycle" : "Intro",
          embedding_model: "gemini-embedding-001",
          embedding_dim: 768,
        }));
        return {
          source_id: "doc-1",
          total: allChunks.length,
          offset,
          limit,
          items: allChunks.slice(offset, offset + limit),
        };
      },
    );
  });

  it("validates and uploads a supported document from NewSession", async () => {
    vi.mocked(api.uploadSource).mockResolvedValue(DOC1);
    vi.mocked(api.createConversation).mockResolvedValue({
      id: "conv-1",
      source_id: "doc-1",
      source_ids: ["doc-1"],
      title: "Tutor: Photosynthesis Paper",
      mode: "tutor",
      rolling_summary: "",
      updated_at: "2026-12-31T00:00:00Z",
    });
    const onCreated = vi.fn();

    const { container } = render(<NewSession name="Alex" onCreated={onCreated} />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    const badFile = new File(["binary"], "malware.exe", { type: "application/octet-stream" });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(/unsupported file type/i);

    const goodFile = new File(["%PDF-1.4 content"], "photosynthesis.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    expect(screen.getByText("photosynthesis.pdf")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Title (optional)"), {
      target: { value: "Photosynthesis Paper" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start studying" }));

    await waitFor(() =>
      expect(api.uploadSource).toHaveBeenCalledWith(goodFile, "Photosynthesis Paper"),
    );
    expect(api.createConversation).toHaveBeenCalledWith("doc-1", "tutor");
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  it("selects multiple documents in Library and starts a multi-doc chat", async () => {
    const onStartMultiChat = vi.fn();
    render(
      <Library
        sources={[DOC1, DOC2]}
        onStudy={vi.fn()}
        onStartMultiChat={onStartMultiChat}
        onSourceAdded={vi.fn()}
        onSourceUpdated={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByLabelText("Select Photosynthesis Paper for multi-document chat"));
    fireEvent.click(
      screen.getByLabelText("Select Cellular Respiration Notes for multi-document chat"),
    );

    expect(screen.getByText("2 documents selected")).toBeInTheDocument();
    await screen.findByText(/Make one from any chat/i);
    fireEvent.click(screen.getByRole("button", { name: "Feynman Coach" }));
    fireEvent.click(screen.getByRole("button", { name: "Start multi-doc chat" }));

    expect(onStartMultiChat).toHaveBeenCalledWith(["doc-1", "doc-2"], "feynman");
  });

  it("uses batched lookup in ChunkViewer from a citation chip, highlights chunk, and re-indexes", async () => {
    vi.mocked(api.getConversation).mockResolvedValue({
      id: "conv-multi",
      source_id: "doc-1",
      source_ids: ["doc-1", "doc-2"],
      title: "Comparison",
      mode: "tutor",
      rolling_summary: "",
      updated_at: "2026-12-31T00:00:00Z",
      messages: [
        {
          id: "m1",
          role: "user",
          mode: "tutor",
          content: "Where does carbon fixation happen?",
        },
        {
          id: "m2",
          role: "assistant",
          mode: "tutor",
          content: "In the stroma [C1].",
          citations: [CITATION],
        },
      ],
    });
    const updatedDoc = { ...DOC1, chunk_count: 25 };
    vi.mocked(api.reindexSource).mockResolvedValue(updatedDoc);
    const onSourceUpdated = vi.fn();

    render(
      <Chat
        id="conv-multi"
        source={DOC1}
        linkedSources={[DOC1, DOC2]}
        onChanged={vi.fn()}
        onSourceUpdated={onSourceUpdated}
        onNewChat={vi.fn()}
      />,
    );

    expect(screen.getByText("Photosynthesis Paper + 1 more")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inspect linked documents" })).toHaveTextContent(
      "2 docs",
    );

    fireEvent.click(await screen.findByRole("button", { name: /C1/i }));

    const viewer = await screen.findByRole("complementary", { name: "Document chunk viewer" });
    expect(await within(viewer).findByText("88% match")).toBeInTheDocument();
    await waitFor(() => {
      const highlighted = viewer.querySelector('[data-highlighted="true"]');
      expect(highlighted).toBeInTheDocument();
      expect(highlighted).toHaveTextContent("Chunk 21");
    });
    expect(api.listSourceChunks).toHaveBeenCalledWith("doc-1", 0, 200);

    fireEvent.click(within(viewer).getByRole("button", { name: "Re-index document" }));
    await waitFor(() => expect(api.reindexSource).toHaveBeenCalledWith("doc-1"));
    expect(onSourceUpdated).toHaveBeenCalledWith(updatedDoc);
  });

  it("handles stale citation IDs after re-index and shows feedback for deleted secondary docs", async () => {
    vi.mocked(api.listSourceChunks).mockResolvedValue({
      source_id: "doc-1",
      total: 1,
      offset: 0,
      limit: 200,
      items: [
        {
          id: "brand-new-chunk-id",
          source_id: "doc-1",
          chunk_index: 0,
          content: "Completely rewritten text with no matching excerpt.",
          token_estimate: 80,
          page_start: 1,
          page_end: 1,
          section_heading: "Overview",
          embedding_model: "gemini-embedding-001",
          embedding_dim: 768,
        },
      ],
    });
    vi.mocked(api.getConversation).mockResolvedValue({
      id: "conv-stale",
      source_id: "doc-1",
      source_ids: ["doc-1"],
      title: "Stale Check",
      mode: "tutor",
      rolling_summary: "",
      updated_at: "2026-12-31T00:00:00Z",
      messages: [
        {
          id: "m1",
          role: "assistant",
          mode: "tutor",
          content: "See [C1] and [C2].",
          citations: [
            { ...CITATION, label: "C1", chunk_id: "old-pre-reindex-id", section_heading: "Old" },
            {
              ...CITATION,
              label: "C2",
              chunk_id: "deleted-chunk",
              source_id: "deleted-doc-2",
              source_title: "Deleted Doc",
            },
          ],
        },
      ],
    });

    render(
      <Chat
        id="conv-stale"
        source={DOC1}
        linkedSources={[DOC1]}
        onChanged={vi.fn()}
        onNewChat={vi.fn()}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: /C2/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/no longer available/i);

    fireEvent.click(screen.getByRole("button", { name: /C1/i }));
    const viewer = await screen.findByRole("complementary", { name: "Document chunk viewer" });
    expect(await within(viewer).findByText(/predates a re-index/i)).toBeInTheDocument();
  });

  it("renders clickable citations and scope subtitle inside StudyPanel", async () => {
    const onSelectCitation = vi.fn();
    vi.mocked(api.listArtifacts).mockResolvedValue([
      {
        id: "quiz-cited",
        source_id: "doc-1",
        artifact_type: "quiz",
        title: "Cited Quiz",
        payload_json: {
          questions: [
            {
              question: "Where does fixation occur?",
              question_type: "mcq",
              options: ["Stroma", "Membrane"],
              correct_answer: "Stroma",
              explanation: "In the stroma.",
            },
          ],
        },
        citations: [CITATION],
      },
    ]);

    render(
      <StudyPanel
        sourceId="doc-1"
        sourceTitle="Photosynthesis Paper"
        onSelectCitation={onSelectCitation}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Scoped to Photosynthesis Paper")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /C1/i }));
    expect(onSelectCitation).toHaveBeenCalledWith(CITATION);
  });
});
