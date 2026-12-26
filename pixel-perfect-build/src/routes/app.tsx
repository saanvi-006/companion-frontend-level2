import { useCallback, useEffect, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { BookOpen, LogOut, PanelLeft, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Chat } from "@/components/workspace/Chat";
import { NewSession } from "@/components/workspace/NewSession";
import { Preferences } from "@/components/workspace/Preferences";
import {
  ApiError,
  deleteSource,
  getCurrentUser,
  getSettings,
  getStoredToken,
  listSources,
  logout,
  type AuthUser,
  type Settings,
  type Source,
} from "@/lib/api";
import { applyPreferences } from "@/lib/preferences";

export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: () => {
    if (!getStoredToken()) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Your study space — Study Companion" }] }),
  component: Workspace,
});

function Workspace() {
  const navigate = useNavigate({ from: "/app" });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [current, setCurrent] = useState<Source | null>(null);
  const [doomed, setDoomed] = useState<Source | null>(null);
  const [sidebar, setSidebar] = useState(() => window.innerWidth >= 768);
  const [error, setError] = useState("");

  const fail = (e: unknown) =>
    setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");

  const load = useCallback(() => {
    setError("");
    Promise.all([getCurrentUser(), getSettings(), listSources()])
      .then(([u, s, list]) => {
        setUser(u);
        setSettings(s);
        setSources(list);
        applyPreferences(s);
      })
      .catch(fail);
  }, []);
  useEffect(load, [load]);

  async function remove(source: Source) {
    try {
      await deleteSource(source.id);
      setSources((list) => list.filter((s) => s.id !== source.id));
      if (current?.id === source.id) setCurrent(null);
    } catch (e) {
      fail(e);
    }
    setDoomed(null);
  }

  if (!user || !settings) {
    return (
      <main className="app-loading" aria-live="polite">
        <p>{error || "Opening your study space…"}</p>
        {error && <Button onClick={load}>Try again</Button>}
      </main>
    );
  }

  const choose = (s: Source | null) => {
    setCurrent(s);
    if (window.innerWidth < 768) setSidebar(false);
  };

  return (
    <main className="flex h-svh bg-background text-foreground">
      {sidebar && (
        <aside className="flex w-64 shrink-0 flex-col gap-3 border-r border-border bg-card p-3">
          <p className="flex items-center gap-2 font-semibold">
            <BookOpen size={18} aria-hidden="true" /> Study Companion
          </p>
          <Button className="button-primary" onClick={() => choose(null)}>
            <Plus size={16} /> New Study Session
          </Button>
          <ul className="flex-1 space-y-1 overflow-y-auto">
            {!sources.length && (
              <li className="text-sm text-muted-foreground">No saved sources yet.</li>
            )}
            {sources.map((s) => (
              <li key={s.id} className="flex items-center rounded-md border border-border">
                <button
                  className="min-w-0 flex-1 p-2 text-left"
                  aria-current={current?.id === s.id}
                  onClick={() => choose(s)}
                >
                  <span
                    className={`block truncate ${current?.id === s.id ? "font-semibold text-primary" : ""}`}
                  >
                    {s.title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {s.estimated_tokens.toLocaleString()} tokens, {s.strategy}
                  </span>
                </button>
                <button
                  className="p-2"
                  aria-label={`Delete ${s.title}`}
                  onClick={() => setDoomed(s)}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground"
            >
              {user.display_name.slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0 text-sm">
              <span className="block truncate">{settings.display_name}</span>
              <span className="block truncate text-muted-foreground">{user.email}</span>
            </span>
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Reading preferences</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90svh] overflow-y-auto">
              <DialogTitle>Reading preferences</DialogTitle>
              <DialogDescription>Saved to your account.</DialogDescription>
              <Preferences settings={settings} onChange={setSettings} />
            </DialogContent>
          </Dialog>
          <Button variant="ghost" onClick={() => void logout().then(() => navigate({ to: "/" }))}>
            <LogOut size={16} /> Log Out
          </Button>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <button
          className="self-start p-3"
          aria-label="Toggle sidebar"
          aria-expanded={sidebar}
          onClick={() => setSidebar(!sidebar)}
        >
          <PanelLeft size={18} />
        </button>
        {error && (
          <p role="alert" className="form-error mx-3">
            {error}
          </p>
        )}
        {current ? (
          <Chat key={current.id} source={current} />
        ) : (
          <NewSession
            onCreated={(s) => {
              setSources((list) => [s, ...list.filter((x) => x.id !== s.id)]);
              setCurrent(s);
            }}
          />
        )}
      </div>
      <Dialog open={doomed !== null} onOpenChange={(open) => !open && setDoomed(null)}>
        <DialogContent>
          <DialogTitle>Delete “{doomed?.title}”?</DialogTitle>
          <DialogDescription>This can’t be undone.</DialogDescription>
          <Button variant="destructive" onClick={() => doomed && void remove(doomed)}>
            Delete source
          </Button>
        </DialogContent>
      </Dialog>
    </main>
  );
}
