import { useEffect, useState } from "react";
import { Brain, FileDown, Layers3, MessageSquareText } from "lucide-react";

const STEPS = [
  {
    icon: MessageSquareText,
    title: "Ask from your notes",
    text: "Chat with a tutor that stays with the material you pasted.",
  },
  {
    icon: Brain,
    title: "Explain it simply",
    text: "Say it in your own words and the Feynman coach finds the gaps.",
  },
  {
    icon: Layers3,
    title: "Practise recall",
    text: "Turn the same notes into a quick quiz or flashcards.",
  },
  {
    icon: FileDown,
    title: "Take it with you",
    text: "Download chats, quizzes and flashcards as PDF or Word.",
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
