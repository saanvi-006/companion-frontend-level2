import { useEffect, useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { BookOpen, Check, Moon, Sun, LogOut } from "lucide-react";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  clearAuthSession,
  getCurrentUser,
  getSettings,
  getStoredToken,
  getTokenExpiresAt,
  logout,
  updateSettings,
  type AuthUser,
  type Settings,
} from "@/lib/api";
import {
  applyPreferences,
  preferencesFromSettings,
  readPreferences,
  type FontFamily,
  type FontSize,
  type LineSpacing,
} from "@/lib/preferences";

export const Route = createFileRoute("/app")({
  ssr: false,
  beforeLoad: () => {
    if (!getStoredToken()) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Your study space — Study Companion" },
      { name: "description", content: "Your quiet, personal Study Companion workspace." },
      { property: "og:title", content: "Your study space — Study Companion" },
      { property: "og:description", content: "Your quiet, personal Study Companion workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppHome,
});

function AppHome() {
  const navigate = useNavigate({ from: "/app" });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");

  useEffect(() => {
    let active = true;
    let expiryTimer: number | undefined;

    if (!getStoredToken()) {
      void navigate({ to: "/" });
      return () => { active = false; };
    }

    const expiresAt = getTokenExpiresAt();
    if (expiresAt !== null) {
      expiryTimer = window.setTimeout(() => {
        clearAuthSession();
        void navigate({ to: "/" });
      }, Math.max(0, expiresAt - Date.now()));
    }

    void Promise.all([getCurrentUser(), getSettings()])
      .then(([currentUser, currentSettings]) => {
        if (!active) return;
        setUser(currentUser);
        setSettings(currentSettings);
        applyPreferences(preferencesFromSettings(currentSettings));
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          clearAuthSession();
          void navigate({ to: "/" });
        }
      });

    return () => {
      active = false;
      if (expiryTimer !== undefined) window.clearTimeout(expiryTimer);
    };
  }, [navigate]);

  async function savePreference(patch: Partial<Settings>) {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    applyPreferences(preferencesFromSettings(next));
    setSaveNotice("Saved on this device.");
    try {
      const saved = await updateSettings(patch);
      setSettings(saved);
      applyPreferences(preferencesFromSettings(saved));
      setSaveNotice("Preferences saved.");
    } catch {
      setSaveNotice("Saved on this device; account sync is unavailable right now.");
    }
  }

  async function handleLogout() {
    setSigningOut(true);
    await logout();
    void navigate({ to: "/" });
  }

  if (loading || !user || !settings) {
    return (
      <main className="app-loading" aria-live="polite">
        <span className="loading-mark"><BookOpen size={20} aria-hidden="true" /></span>
        <p>Opening your study space…</p>
      </main>
    );
  }

  const initialPreferences = readPreferences();

  return (
    <main className="app-page">
      <header className="app-header page-frame">
        <Link to="/app" className="brand-link" aria-label="Study Companion workspace">
          <span className="brand-mark" aria-hidden="true"><BookOpen size={19} strokeWidth={1.8} /></span>
          <span>Study Companion</span>
        </Link>
        <div className="app-header-actions">
          <div className="theme-control">
            <Sun size={16} aria-hidden="true" />
            <Label htmlFor="dark-theme-switch">Dark theme</Label>
            <Switch
              id="dark-theme-switch"
              checked={settings.theme === "dark"}
              onCheckedChange={(checked) => { void savePreference({ theme: checked ? "dark" : "light" }); }}
              aria-label="Use dark theme"
            />
            <Moon className="theme-moon" size={15} aria-hidden="true" />
          </div>
          <button className="logout-button" type="button" onClick={() => void handleLogout()} disabled={signingOut}>
            <LogOut size={16} aria-hidden="true" />
            {signingOut ? "Logging out…" : "Log Out"}
          </button>
        </div>
      </header>

      <section className="workspace-intro page-frame" aria-labelledby="workspace-title">
        <p className="eyebrow"><span className="eyebrow-dot" /> Your study space</p>
        <h1 id="workspace-title">Good to have you here, <em>{settings.display_name || user.display_name}.</em></h1>
        <p className="workspace-description">A clear mind starts with a comfortable place to think.</p>
      </section>

      <section className="workspace-card page-frame" aria-labelledby="preferences-title">
        <div className="workspace-card-heading">
          <div>
            <p className="eyebrow">Make it comfortable</p>
            <h2 id="preferences-title">Reading preferences</h2>
            <p>Choose the text and pace that work best for you.</p>
          </div>
          <span className="preference-stamp" aria-hidden="true"><Check size={16} /></span>
        </div>

        <div className="preferences-grid">
          <div className="preference-field">
            <Label htmlFor="font-family">Font family</Label>
            <Select
              value={settings.font_family}
              onValueChange={(value) => { void savePreference({ font_family: value as FontFamily }); }}
            >
              <SelectTrigger id="font-family" className="preference-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="system">System default</SelectItem>
                <SelectItem value="lexend">Lexend</SelectItem>
                <SelectItem value="atkinson">Atkinson Hyperlegible</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="preference-field">
            <Label>Text size</Label>
            <div className="segmented-control" role="group" aria-label="Text size">
              {(["sm", "md", "lg"] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  className="segment-button"
                  aria-pressed={settings.font_size === size}
                  onClick={() => { void savePreference({ font_size: size as FontSize }); }}
                >
                  {size === "sm" ? "Small" : size === "md" ? "Medium" : "Large"}
                </button>
              ))}
            </div>
          </div>

          <div className="preference-field">
            <Label htmlFor="line-spacing">Line spacing</Label>
            <Select
              value={settings.line_spacing}
              onValueChange={(value) => { void savePreference({ line_spacing: value as LineSpacing }); }}
            >
              <SelectTrigger id="line-spacing" className="preference-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="relaxed">Relaxed</SelectItem>
                <SelectItem value="loose">Loose</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="preference-field motion-field">
            <div>
              <Label htmlFor="reduce-motion">Reduce motion</Label>
              <p>Turn off animation and transitions</p>
            </div>
            <Switch
              id="reduce-motion"
              checked={settings.reduce_motion}
              onCheckedChange={(checked) => { void savePreference({ reduce_motion: checked }); }}
              aria-label="Reduce motion"
            />
          </div>
        </div>
        <p className="save-notice" role="status" aria-live="polite">
          {saveNotice || `${initialPreferences.theme === settings.theme ? "Preferences are ready." : "Preferences updated."}`}
        </p>
      </section>

      <footer className="app-footer page-frame">
        <span>Signed in as {user.email}</span>
        <span>Your preferences follow you on this device.</span>
      </footer>
    </main>
  );
}