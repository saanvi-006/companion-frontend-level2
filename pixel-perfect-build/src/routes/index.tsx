import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  FileDown,
  Layers3,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, getStoredToken, login, signUp, storeAuthSession } from "@/lib/api";

type AuthMode = "login" | "signup";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Study Companion — learn with clarity" },
      {
        name: "description",
        content:
          "A calm study workspace for learning from your sources, explaining ideas, and remembering what matters.",
      },
      { property: "og:title", content: "Study Companion — learn with clarity" },
      {
        property: "og:description",
        content:
          "A calm study workspace for learning from your sources, explaining ideas, and remembering what matters.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate({ from: "/" });
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);

  useEffect(() => {
    if (getStoredToken()) {
      void navigate({ to: "/app" });
    }
  }, [navigate]);

  return (
    <main className="landing-page">
      <header className="site-header page-frame">
        <Link to="/" className="brand-link" aria-label="Study Companion home">
          <span className="brand-mark" aria-hidden="true">
            <BookOpen size={19} strokeWidth={1.8} />
          </span>
          <span>Study Companion</span>
        </Link>
        <nav className="header-actions" aria-label="Account">
          <Button className="button-quiet" variant="ghost" onClick={() => setAuthMode("login")}>
            Log In
          </Button>
          <Button className="button-primary button-small" onClick={() => setAuthMode("signup")}>
            Sign Up <ArrowUpRight size={16} aria-hidden="true" />
          </Button>
        </nav>
      </header>

      <section className="hero-section page-frame" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" /> A thoughtful study workspace
          </p>
          <h1 id="hero-title">
            Learn with clarity.
            <br />
            <em>Remember what matters.</em>
          </h1>
          <p className="hero-description">
            Turn your notes and readings into a steady learning rhythm: ask grounded questions,
            explain ideas in your own words, and check what stayed with you.
          </p>
          <div className="hero-actions">
            <Button className="button-primary button-large" onClick={() => setAuthMode("signup")}>
              Start studying <ArrowRight size={17} aria-hidden="true" />
            </Button>
            <Button className="button-text" variant="ghost" onClick={() => setAuthMode("login")}>
              I already have an account
            </Button>
          </div>
          <p className="ai-disclosure">
            <Sparkles size={15} aria-hidden="true" />
            <span>Study text submitted for AI features is sent to the configured Gemini API.</span>
          </p>
        </div>

        <aside className="workflow-card" aria-label="A four-step study workflow">
          <div className="workflow-card-top">
            <span className="workflow-kicker">A study rhythm that sticks</span>
            <span className="workflow-count">
              01 <span>/</span> 04
            </span>
          </div>
          <div className="workflow-list">
            <div className="workflow-step workflow-step-active">
              <span className="step-icon">
                <MessageSquareText size={18} aria-hidden="true" />
              </span>
              <span className="step-copy">
                <strong>Ask from your sources</strong>
                <small>Grounded tutor chat</small>
              </span>
              <span className="step-check">
                <Check size={14} aria-hidden="true" />
              </span>
            </div>
            <div className="workflow-step">
              <span className="step-icon">
                <Brain size={18} aria-hidden="true" />
              </span>
              <span className="step-copy">
                <strong>Explain it simply</strong>
                <small>Feynman-style coaching</small>
              </span>
              <span className="step-number">02</span>
            </div>
            <div className="workflow-step">
              <span className="step-icon">
                <Layers3 size={18} aria-hidden="true" />
              </span>
              <span className="step-copy">
                <strong>Practice recall</strong>
                <small>Quizzes and flashcards</small>
              </span>
              <span className="step-number">03</span>
            </div>
            <div className="workflow-step">
              <span className="step-icon">
                <FileDown size={18} aria-hidden="true" />
              </span>
              <span className="step-copy">
                <strong>Take your work with you</strong>
                <small>Markdown, PDF, and DOCX</small>
              </span>
              <span className="step-number">04</span>
            </div>
          </div>
          <div className="workflow-note">
            <span className="note-rule" />
            <span>Small steps. Deeper understanding.</span>
          </div>
        </aside>
      </section>

      <section className="features-section page-frame" aria-labelledby="features-title">
        <div className="section-heading">
          <p className="eyebrow">A little structure goes a long way</p>
          <h2 id="features-title">
            Study in a way that feels like <em>you.</em>
          </h2>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-icon">
              <MessageSquareText size={19} aria-hidden="true" />
            </span>
            <h3>Stay close to the source</h3>
            <p>
              Ask a tutor about your material and keep explanations grounded in what you’re
              studying.
            </p>
          </article>
          <article className="feature-card">
            <span className="feature-icon">
              <Brain size={19} aria-hidden="true" />
            </span>
            <h3>Find your own explanation</h3>
            <p>
              A gentle Feynman coach helps you say an idea simply and notice what needs another
              look.
            </p>
          </article>
          <article className="feature-card">
            <span className="feature-icon">
              <Layers3 size={19} aria-hidden="true" />
            </span>
            <h3>Practice active recall</h3>
            <p>Move from reading to remembering with quick quizzes and useful flashcards.</p>
          </article>
          <article className="feature-card">
            <span className="feature-icon">
              <FileDown size={19} aria-hidden="true" />
            </span>
            <h3>Keep a copy of your work</h3>
            <p>Export your study notes in Markdown, PDF, or DOCX when you need them elsewhere.</p>
          </article>
        </div>
      </section>

      <footer className="landing-footer page-frame">
        <span>
          <BookOpen size={15} aria-hidden="true" /> Study Companion
        </span>
        <span>Make room for understanding.</span>
      </footer>

      <AuthDialog mode={authMode} onModeChange={setAuthMode} />
    </main>
  );
}

function AuthDialog({
  mode,
  onModeChange,
}: {
  mode: AuthMode | null;
  onModeChange: (mode: AuthMode | null) => void;
}) {
  const navigate = useNavigate({ from: "/" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError(null);
  }, [mode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const session =
        mode === "signup"
          ? await signUp({ email, password, display_name: displayName })
          : await login({ email, password });
      storeAuthSession(session);
      onModeChange(null);
      void navigate({ to: "/app" });
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open) onModeChange(null);
      }}
    >
      <DialogContent className="auth-dialog">
        <DialogHeader className="auth-dialog-header">
          <span className="dialog-mark" aria-hidden="true">
            <BookOpen size={20} />
          </span>
          <DialogTitle className="auth-title">
            {mode === "signup" ? "Make a little room to learn" : "Welcome back"}
          </DialogTitle>
          <DialogDescription className="auth-description">
            {mode === "signup"
              ? "Create your study space and begin with one clear step."
              : "Pick up your study rhythm where you left it."}
          </DialogDescription>
        </DialogHeader>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "signup" && (
            <label className="field-label" htmlFor="display-name">
              Display name
              <input
                id="display-name"
                autoComplete="name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                required
                maxLength={80}
                className="auth-input"
              />
            </label>
          )}
          <label className="field-label" htmlFor="email">
            Email address
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="auth-input"
            />
          </label>
          <label className="field-label" htmlFor="password">
            Password
            <input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              aria-describedby="password-hint"
              className="auth-input"
            />
            <span className="field-hint" id="password-hint">
              At least 8 characters
            </span>
          </label>
          {error && (
            <p className="form-error" role="alert" aria-live="polite">
              {error}
            </p>
          )}
          <Button className="button-primary button-submit" type="submit" disabled={submitting}>
            {submitting ? "One moment…" : mode === "signup" ? "Create account" : "Log In"}
            {!submitting && <ArrowRight size={16} aria-hidden="true" />}
          </Button>
        </form>
        <p className="auth-switch-copy">
          {mode === "signup" ? "Already have an account?" : "New to Study Companion?"}{" "}
          <button
            type="button"
            className="auth-switch-button"
            onClick={() => onModeChange(mode === "signup" ? "login" : "signup")}
          >
            {mode === "signup" ? "Log in" : "Create an account"}
          </button>
        </p>
      </DialogContent>
    </Dialog>
  );
}

function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  if (error.status === 401) return "That email and password combination didn’t match.";
  if (error.status === 409)
    return "An account with this email already exists. Try logging in instead.";
  if (error.status === 429) return "Too many attempts. Please try again in a minute.";
  if (error.status === 0)
    return "We couldn’t reach the service. Check your connection and try again.";
  return error.detail || "Something went wrong. Please try again.";
}
