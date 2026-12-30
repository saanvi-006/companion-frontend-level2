import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Library as LibraryIcon,
  LogOut,
  PanelLeft,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Library } from "@/components/workspace/Library";
import { Chat } from "@/components/workspace/Chat";
import { NewSession } from "@/components/workspace/NewSession";
import { Preferences } from "@/components/workspace/Preferences";
import {
  ApiError,
  createConversation,
  deleteChat,
  deleteSource,
  getCurrentUser,
  getSettings,
  getStoredToken,
  listChats,
  listSources,
  logout,
  type AuthUser,
  type Conversation,
  type Settings,
  type Source,
} from "@/lib/api";
import { applyPreferences } from "@/lib/preferences";

export const Route = createFileRoute("/app")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    view: typeof search["view"] === "string" ? search["view"] : "new",
  }),
  beforeLoad: () => {
    if (!getStoredToken()) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Your study space — Study Companion" }] }),
  component: Workspace,
});

function Workspace() {
  const navigate = useNavigate({ from: "/app" });
  const { view } = Route.useSearch();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [query, setQuery] = useState("");
  const [doomed, setDoomed] = useState<Source | null>(null);
  const [sidebar, setSidebar] = useState(() => window.innerWidth >= 768);
  const [error, setError] = useState("");

  const fail = (e: unknown) =>
    setError(e instanceof ApiError ? e.detail : "Something went wrong. Try again.");

  const load = useCallback(() => {
    setError("");
    Promise.all([getCurrentUser(), getSettings(), listSources(), listChats()])
      .then(([u, s, list, history]) => {
        setChats(history.sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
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
      setChats((list) => list.filter((c) => c.source_id !== source.id));
      if (chats.some((c) => c.id === view && c.source_id === source.id)) choose("new");
      // Chats on deleted notes can no longer be answered, so remove them too.
      await Promise.all(
        chats.filter((c) => c.source_id === source.id).map((c) => deleteChat(c.id)),
      );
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

  const choose = (next: string) => {
    void navigate({ search: { view: next } });
    if (window.innerWidth < 768) setSidebar(false);
  };
  const addChat = (c: Conversation) => {
    setChats((list) => [c, ...list]);
    choose(c.id);
  };
  const chatOn = (s: Source) => void createConversation(s.id, "tutor").then(addChat).catch(fail);
  const name = settings.display_name || user.display_name;
  const open = chats.find((c) => c.id === view);
  const titleOf = (c: Conversation) =>
    c.title || sources.find((s) => s.id === c.source_id)?.title || "Untitled chat";
  const item =
    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-background aria-[current=true]:bg-background";

  return (
    <main className="flex h-svh bg-background text-foreground">
      {sidebar && (
        <aside className="flex w-64 shrink-0 flex-col gap-1 border-r border-border bg-card p-2">
          <Link
            to="/"
            aria-label="Study Companion home"
            className="flex items-center gap-2 p-2 text-left text-lg font-semibold text-foreground no-underline"
          >
            <BookOpen size={20} aria-hidden="true" /> Study Companion
          </Link>
          <button className={item} aria-current={view === "new"} onClick={() => choose("new")}>
            <Plus size={17} /> New chat
          </button>
          <button
            className={item}
            aria-current={view === "library"}
            onClick={() => choose("library")}
          >
            <LibraryIcon size={17} /> Library
          </button>
          <Dialog>
            <DialogTrigger asChild>
              <button className={item}>
                <Settings2 size={17} /> Reading preferences
              </button>
            </DialogTrigger>
            <DialogContent className="max-h-[90svh] overflow-y-auto">
              <DialogTitle>Reading preferences</DialogTitle>
              <DialogDescription>Saved to your account.</DialogDescription>
              <Preferences settings={settings} onChange={setSettings} />
            </DialogContent>
          </Dialog>
          <input
            aria-label="Search chats"
            placeholder="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mt-2 rounded-lg border border-border bg-background px-2 py-1 text-sm"
          />
          <h2 className="px-2 pt-2 text-sm text-muted-foreground">Chats</h2>
          <ul className="flex-1 overflow-y-auto">
            {!chats.length && (
              <li className="px-2 text-sm text-muted-foreground">Your chats will appear here.</li>
            )}
            {chats
              .filter((c) => titleOf(c).toLowerCase().includes(query.toLowerCase()))
              .map((c) => (
                <li key={c.id} className="group flex items-center">
                  <button
                    className={`${item} min-w-0`}
                    aria-current={view === c.id}
                    onClick={() => choose(c.id)}
                  >
                    <span className="truncate">{titleOf(c)}</span>
                  </button>
                  <button
                    aria-label={`Delete chat ${titleOf(c)}`}
                    className="p-1 opacity-60 group-hover:opacity-100 focus:opacity-100"
                    onClick={() => {
                      if (window.confirm(`Delete the chat “${titleOf(c)}”?`))
                        deleteChat(c.id)
                          .then(() => {
                            setChats((list) => list.filter((x) => x.id !== c.id));
                            if (view === c.id) choose("new");
                          })
                          .catch(fail);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
          </ul>
          <div className="flex items-center gap-2 border-t border-border p-2">
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-full bg-primary text-sm text-primary-foreground"
            >
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span className="mr-auto min-w-0 text-sm">
              <span className="block truncate">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
            <button
              aria-label="Log Out"
              title="Log Out"
              onClick={() => void logout().then(() => navigate({ to: "/" }))}
            >
              <LogOut size={17} />
            </button>
          </div>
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
        {view === "library" ? (
          <Library sources={sources} onStudy={chatOn} onDelete={setDoomed} />
        ) : open ? (
          <Chat
            key={open.id}
            id={open.id}
            source={sources.find((s) => s.id === open.source_id)}
            onChanged={(patch) =>
              setChats((list) => list.map((c) => (c.id === open.id ? { ...c, ...patch } : c)))
            }
            onNewChat={() => {
              const source = sources.find((s) => s.id === open.source_id);
              if (source) chatOn(source);
            }}
          />
        ) : (
          <NewSession
            name={name}
            onCreated={(s, c) => {
              setSources((list) => [s, ...list.filter((x) => x.id !== s.id)]);
              addChat(c);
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
