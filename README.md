# Study Companion — Level 2 Frontend (Documents & RAG)

React and TanStack Start frontend for the [Study Companion](https://github.com/saanvi-006/study-companion) Level 2 FastAPI backend (document upload, chunking, vector search, multi-document chat, and verified citations).

## Features (Level 2)
- Upload PDF, Word (`.docx`), Markdown (`.md`), and plain text (`.txt`) files (up to 10 MB) or paste notes directly
- Inspect and paginate indexed chunks in the built-in Chunk Viewer, with embedding re-indexing support
- Select multiple documents in the Library to start a cross-document Tutor or Feynman Coach chat
- Click server-verified citation pills (`[C1]`, `[C2]`, …) on replies and study artifacts to jump straight to the exact source chunk
- Quizzes, flashcards (3D flip, reverse mode, shuffle, deck overview, focus mode), MD/PDF/DOCX exports, and persistent preferences

## Local development
```sh
# 1. In the backend's level2/ folder
python -m uvicorn main:app --port 8000
# 2. Here
bun install
bun run dev
```

Settings are in `.env.example` (`BACKEND_URL` in dev, `VITE_API_BASE_URL` in production on Vercel).

Checks: `bun run test`, `bun run lint`, `bun run build`.

Security note: the login token is kept in `localStorage`, which any script running on the page could read.
