# PrepNest — Level 2 Frontend (Intermediate · Documents & RAG)

React and TanStack Start frontend for the [Study Companion](https://github.com/saanvi-006/study-companion) Level 2 FastAPI backend (document upload, chunking, vector search, multi-document chat, and verified citations).

## PrepNest Repositories & Live Deployments

| Tier | Level | Live App | Frontend Repo | Backend |
| --- | --- | --- | --- | --- |
| **Beginner** | Level 1 (Text only) | https://study-companion-level1.vercel.app/ | [pixel-perfect-build](https://github.com/saanvi-006/pixel-perfect-build) | [study-companion](https://github.com/saanvi-006/study-companion) (`level1/`) |
| **Intermediate** | Level 2 (Documents & RAG) | https://study-companion-level2.vercel.app/ | [companion-frontend-level2](https://github.com/saanvi-006/companion-frontend-level2) | [study-companion](https://github.com/saanvi-006/study-companion) (`level2/`) |
| **Advanced** | Level 3 (Production RAG & Voice) | https://study-companion-level3.vercel.app/ | [companion-frontend-level3](https://github.com/saanvi-006/companion-frontend-level3) | [study-companion](https://github.com/saanvi-006/study-companion) (`level3/`) |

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
