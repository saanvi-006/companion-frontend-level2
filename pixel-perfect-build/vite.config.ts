// The Lovable preset already includes TanStack Start, React, Tailwind and path aliases.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    server: {
      // In development /api is forwarded to the backend, so no CORS setup is needed.
      proxy: { "/api": process.env["BACKEND_URL"] || "http://127.0.0.1:8000" },
    },
  },
});
