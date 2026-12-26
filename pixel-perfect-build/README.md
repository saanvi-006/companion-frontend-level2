# Study Companion (frontend)

React and TanStack Start app for the [Study Companion](https://github.com/saanvi-006/study-companion) FastAPI backend.

```sh
# 1. In the backend's level1/ folder
python -m uvicorn main:app --port 8000
# 2. Here
bun install
bun run dev
```

Settings are in `.env.example`. Checks: `bun run test`, `bun run lint`, `bun run build`.

Security note: the login token is kept in localStorage, which any script running on the page could read.
