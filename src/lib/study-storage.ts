import type { ChatMode } from "@/lib/api";

const QUIZ_KEY = "sc_quiz_progress";
const FLASHCARD_KEY = "sc_flashcard_progress";
const CHAT_DRAFTS_KEY = "sc_chat_drafts";
const NEW_SESSION_DRAFT_KEY = "sc_new_session_draft";

export interface FlashcardProgress {
  at: number;
  back: boolean;
  reversed: boolean;
  order: number[] | null;
  viewAll: boolean;
}

export interface NewSessionDraft {
  title: string;
  text: string;
  mode: ChatMode;
}

// In-memory fallback so progress and drafts persist within the session even if localStorage is blocked.
const memoryStore = new Map<string, string>();

function readJson<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  if (typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = memoryStore.get(key) ?? null;
    }
  } else {
    raw = memoryStore.get(key) ?? null;
  }
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  const serialized = JSON.stringify(value);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(key, serialized);
      memoryStore.delete(key);
      return;
    } catch {
      // Fall through to the in-memory fallback when storage is unavailable.
    }
  }
  memoryStore.set(key, serialized);
}

function removeKey(key: string): void {
  memoryStore.delete(key);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  }
}

export function readQuizProgress(artifactId: string): Record<number, number> {
  const all = readJson<Record<string, unknown>>(QUIZ_KEY, {});
  const entry = all[artifactId];
  if (!entry || typeof entry !== "object") return {};
  const cleaned: Record<number, number> = {};
  for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
    const q = Number(k);
    if (Number.isInteger(q) && q >= 0 && typeof v === "number" && Number.isInteger(v) && v >= 0) {
      cleaned[q] = v;
    }
  }
  return cleaned;
}

export function saveQuizProgress(artifactId: string, picked: Record<number, number>): void {
  const all = readJson<Record<string, Record<number, number>>>(QUIZ_KEY, {});
  if (Object.keys(picked).length === 0) {
    delete all[artifactId];
  } else {
    all[artifactId] = picked;
  }
  writeJson(QUIZ_KEY, all);
}

export function normalizeDeckOrder(order: unknown, length: number): number[] | null {
  if (!Array.isArray(order) || order.length !== length) return null;
  const seen = new Set<number>();
  const result: number[] = [];
  for (const item of order) {
    if (typeof item !== "number" || !Number.isInteger(item) || item < 0 || item >= length) {
      return null;
    }
    if (seen.has(item)) return null;
    seen.add(item);
    result.push(item);
  }
  return result;
}

export function readFlashcardProgress(artifactId: string, length: number): FlashcardProgress {
  const fallback: FlashcardProgress = {
    at: 0,
    back: false,
    reversed: false,
    order: null,
    viewAll: false,
  };
  if (length <= 0) return fallback;
  const all = readJson<Record<string, unknown>>(FLASHCARD_KEY, {});
  const raw = all[artifactId];
  if (!raw || typeof raw !== "object") return fallback;
  const rec = raw as Record<string, unknown>;
  const rawAt = typeof rec["at"] === "number" && Number.isInteger(rec["at"]) ? rec["at"] : 0;
  return {
    at: Math.min(length - 1, Math.max(0, rawAt)),
    back: rec["back"] === true,
    reversed: rec["reversed"] === true,
    order: normalizeDeckOrder(rec["order"], length),
    viewAll: rec["viewAll"] === true,
  };
}

export function saveFlashcardProgress(artifactId: string, progress: FlashcardProgress): void {
  const all = readJson<Record<string, FlashcardProgress>>(FLASHCARD_KEY, {});
  all[artifactId] = progress;
  writeJson(FLASHCARD_KEY, all);
}

export function removeArtifactProgress(artifactId: string): void {
  const quizzes = readJson<Record<string, Record<number, number>>>(QUIZ_KEY, {});
  if (artifactId in quizzes) {
    delete quizzes[artifactId];
    writeJson(QUIZ_KEY, quizzes);
  }
  const decks = readJson<Record<string, FlashcardProgress>>(FLASHCARD_KEY, {});
  if (artifactId in decks) {
    delete decks[artifactId];
    writeJson(FLASHCARD_KEY, decks);
  }
}

export function readChatDraft(chatId: string): string {
  const all = readJson<Record<string, unknown>>(CHAT_DRAFTS_KEY, {});
  const value = all[chatId];
  return typeof value === "string" ? value : "";
}

export function saveChatDraft(chatId: string, text: string): void {
  const all = readJson<Record<string, string>>(CHAT_DRAFTS_KEY, {});
  if (text.length === 0) {
    delete all[chatId];
  } else {
    all[chatId] = text;
  }
  writeJson(CHAT_DRAFTS_KEY, all);
}

export function removeChatDraft(chatId: string): void {
  saveChatDraft(chatId, "");
}

export function readNewSessionDraft(): NewSessionDraft {
  const raw = readJson<Partial<Record<keyof NewSessionDraft, unknown>>>(NEW_SESSION_DRAFT_KEY, {});
  return {
    title: typeof raw.title === "string" ? raw.title : "",
    text: typeof raw.text === "string" ? raw.text : "",
    mode: raw.mode === "feynman" ? "feynman" : "tutor",
  };
}

export function saveNewSessionDraft(draft: NewSessionDraft): void {
  if (!draft.title && !draft.text && draft.mode === "tutor") {
    removeKey(NEW_SESSION_DRAFT_KEY);
    return;
  }
  writeJson(NEW_SESSION_DRAFT_KEY, draft);
}

export function clearNewSessionDraft(): void {
  removeKey(NEW_SESSION_DRAFT_KEY);
}

export function clearAllStudyStorage(): void {
  for (const key of [
    QUIZ_KEY,
    FLASHCARD_KEY,
    CHAT_DRAFTS_KEY,
    NEW_SESSION_DRAFT_KEY,
    "sc_preferences",
    "sc_prefs",
  ]) {
    removeKey(key);
  }
}
