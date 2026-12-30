import { useEffect, useState } from "react";
import { FileUp, Layers, MessageSquareQuote, Sparkles } from "lucide-react";

const STEPS = [
  {
    icon: FileUp,
    title: "Upload your documents",
    text: "Drop in PDFs, Word files, Markdown, or pasted notes — indexed into searchable chunks.",
  },
  {
    icon: MessageSquareQuote,
    title: "Chat across multiple files",
    text: "Ask one tutor or Feynman coach across several readings, with clickable citations.",
  },
  {
    icon: Layers,
    title: "Inspect exact passages",
    text: "Click any citation chip to open the source chunk, page number, and match score.",
  },
  {
    icon: Sparkles,
    title: "Practise & export",
    text: "Generate grounded quizzes and flashcards, then download as MD, PDF, or Word.",
  },
];

export function Showcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const still =
      document.documentElement.dataset["reduceMotion"] === "true" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (paused || still) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % STEPS.length), 3500);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <ol
      className={`showcase ${paused ? "is-paused" : ""}`}
      aria-label="How you study here"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {STEPS.map(({ icon: Icon, title, text }, i) => (
        <li key={title}>
          <button type="button" aria-expanded={active === i} onClick={() => setActive(i)}>
            <span className="showcase-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="showcase-copy">
              <strong>{title}</strong>
              <span className="showcase-text">
                <span>{text}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
