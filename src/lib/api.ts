import type { Preferences } from "@/lib/preferences";

export interface AuthUser {
  id: string;
  email: string;
  display_name: string;
  created_at: string;
}
export interface AuthSession {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
}
export interface Settings extends Preferences {
  email: string;
  display_name: string;
}
export type ChatMode = "tutor" | "feynman";
export interface Digest {
  overall_summary: string;
  key_concepts: string[];
  sections: { index: number; title: string; summary: string }[];
}
export interface Source {
  id: string;
  title: string;
  source_type: string;
  filename?: string | null;
  mime_type?: string;
  char_count?: number;
  estimated_tokens: number;
  page_count?: number | null;
  chunk_count?: number;
  strategy: string;
  embedding_model?: string | null;
  embedding_dim?: number | null;
  index_status?: string;
  digest_json: Digest | null;
  created_at?: string;
}
export interface Citation {
  label: string;
  chunk_id: string;
  source_id: string;
  source_title: string;
  filename?: string | null;
  page_start?: number | null;
  page_end?: number | null;
  section_heading?: string | null;
  location: string;
  excerpt: string;
  score: number;
}
export interface Chunk {
  id: string;
  source_id: string;
  chunk_index: number;
  content: string;
  token_estimate: number;
  page_start?: number | null;
  page_end?: number | null;
  section_heading?: string | null;
  char_start?: number;
  char_end?: number;
  embedding_model: string;
  embedding_dim: number;
}
export interface ChunkList {
  source_id: string;
  total: number;
  offset: number;
  limit: number;
  items: Chunk[];
}
export interface Message {
  id: string;
  role: string;
  mode: ChatMode;
  content: string;
  citations?: Citation[];
}
export interface Conversation {
  id: string;
  source_id: string | null;
  source_ids?: string[];
  title: string;
  mode: ChatMode;
  rolling_summary: string;
  updated_at: string;
}
export interface ConversationDetail extends Conversation {
  messages: Message[];
}
export interface Question {
  question: string;
  question_type: "mcq" | "short_answer";
  options: string[];
  correct_answer: string;
  explanation: string;
}
export interface Card {
  front: string;
  back: string;
  hint: string;
}
export interface Artifact {
  id: string;
  source_id: string;
  artifact_type: "quiz" | "flashcards";
  title: string;
  payload_json: { questions?: Question[]; cards?: Card[] };
  citations?: Citation[];
}
export interface ChatTurn {
  user_message: Message;
  assistant_message: Message;
  citations?: Citation[];
  retrieved_chunk_count?: number;
  fallback_used: boolean;
  rolling_summary: string;
  artifact: Artifact | null;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: string,
  ) {
    super(detail);
  }
}

const BASE = import.meta.env["VITE_API_BASE_URL"] || "";
const TOKEN = "sc_token";
const EXPIRY = "sc_expires_at";
/** The backend may embed chunks or try several AI models in turn, so AI calls need a long limit. */
const AI_TIMEOUT = 300_000;
const OFFLINE = "Can’t reach the server. Check that it’s running, then try again.";

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(EXPIRY);
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  if (Number(localStorage.getItem(EXPIRY) || Infinity) <= Date.now()) clearAuthSession();
  return localStorage.getItem(TOKEN);
}

export function storeAuthSession(s: AuthSession): void {
  localStorage.setItem(TOKEN, s.access_token);
  localStorage.setItem(EXPIRY, String(Date.now() + s.expires_in * 1000));
}

interface Options {
  keep401?: boolean;
  method?: string;
  body?: unknown;
  timeout?: number;
  publicCall?: boolean;
}

function extractErrorDetail(data: unknown): string | null {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const text = (detail as { loc?: string[]; msg: string }[]).map(
      (d) => `${d.loc?.at(-1)}: ${d.msg}`,
    );
    return text.join(". ");
  }
  return null;
}

async function request<T>(
  path: string,
  { method = "GET", body, timeout = 30_000, publicCall, keep401 }: Options = {},
): Promise<T> {
  const token = publicCall ? null : getStoredToken();
  const isFormData = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? null : isFormData ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
    const slow = error instanceof Error && error.name === "TimeoutError";
    throw new ApiError(0, slow ? "The server took too long to answer. Try again." : OFFLINE);
  }
  const data: unknown = await res.json().catch(() => null);
  if (res.ok && data !== null) return data as T;

  // Only a rejected token ends the session; outages and other errors never do.
  if (res.status === 401 && !publicCall && !keep401) {
    clearAuthSession();
    window.location.assign("/");
  }
  const detail = extractErrorDetail(data);
  if (detail !== null) throw new ApiError(res.status, detail);
  throw new ApiError(0, OFFLINE);
}

type Credentials = { email: string; password: string };
export const signUp = (body: Credentials & { display_name: string }) =>
  request<AuthSession>("/api/auth/signup", { method: "POST", body, publicCall: true });
export const login = (body: Credentials) =>
  request<AuthSession>("/api/auth/login", { method: "POST", body, publicCall: true });
export async function logout(): Promise<void> {
  try {
    await request("/api/auth/logout", { method: "POST" });
  } catch {
    // The local token is removed either way.
  } finally {
    clearAuthSession();
  }
}
export const getCurrentUser = () => request<AuthUser>("/api/auth/me");
export const getSettings = () => request<Settings>("/api/settings");
export const updateSettings = (body: Partial<Settings>) =>
  request<Settings>("/api/settings", { method: "PUT", body });

const id = encodeURIComponent;
export const listSources = () => request<Source[]>("/api/sources");
export const createSource = (title: string, raw_text: string) =>
  request<Source>("/api/sources", {
    method: "POST",
    body: { title, raw_text },
    timeout: AI_TIMEOUT,
  });
export function uploadSource(file: File, title = ""): Promise<Source> {
  const form = new FormData();
  form.append("file", file);
  if (title.trim()) form.append("title", title.trim());
  return request<Source>("/api/sources/upload", {
    method: "POST",
    body: form,
    timeout: AI_TIMEOUT,
  });
}
export const listSourceChunks = (sourceId: string, offset = 0, limit = 20) =>
  request<ChunkList>(`/api/sources/${id(sourceId)}/chunks?offset=${offset}&limit=${limit}`);
export const reindexSource = (sourceId: string) =>
  request<Source>(`/api/sources/${id(sourceId)}/reindex`, {
    method: "POST",
    timeout: AI_TIMEOUT,
  });
export const deleteSource = (sourceId: string) =>
  request(`/api/sources/${id(sourceId)}`, { method: "DELETE" });

export const listConversations = (sourceId: string) =>
  request<Conversation[]>(`/api/conversations?source_id=${id(sourceId)}`);
export const createConversation = (sourceTarget: string | string[], mode: ChatMode, title = "") => {
  const body = Array.isArray(sourceTarget)
    ? { source_ids: sourceTarget, mode, title }
    : { source_id: sourceTarget, mode, title };
  return request<Conversation>("/api/conversations", { method: "POST", body });
};
export const getConversation = (convId: string) =>
  request<ConversationDetail>(`/api/conversations/${id(convId)}`);
export const setMode = (convId: string, mode: ChatMode) =>
  request<Conversation>(`/api/conversations/${id(convId)}`, { method: "PATCH", body: { mode } });
/** Kept separate so Level 3 can swap in streaming. */
export const sendMessage = (convId: string, content: string) =>
  request<ChatTurn>(`/api/conversations/${id(convId)}/messages`, {
    method: "POST",
    body: { content },
    timeout: AI_TIMEOUT,
  });

export const listChats = () => request<Conversation[]>("/api/conversations");
export const renameChat = (convId: string, title: string) =>
  request<Conversation>(`/api/conversations/${id(convId)}`, { method: "PATCH", body: { title } });
export const deleteChat = (convId: string) =>
  request(`/api/conversations/${id(convId)}`, { method: "DELETE" });
export const listArtifacts = (sourceId?: string) =>
  request<Artifact[]>(`/api/artifacts${sourceId ? `?source_id=${id(sourceId)}` : ""}`);
export const makeArtifact = (
  sourceId: string,
  kind: "quiz" | "flashcards",
  count = 5,
  topic = "",
) =>
  request<Artifact>(`/api/sources/${id(sourceId)}/${kind}`, {
    method: "POST",
    body: topic ? { count, topic } : { count },
    timeout: AI_TIMEOUT,
  });
export const deleteArtifact = (artifactId: string) =>
  request(`/api/artifacts/${id(artifactId)}`, { method: "DELETE" });

async function download(path: string, fallbackName: string, body?: unknown) {
  const headers: Record<string, string> = { Authorization: `Bearer ${getStoredToken()}` };
  if (body) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : null,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    const slow = error instanceof Error && error.name === "TimeoutError";
    throw new ApiError(0, slow ? "The server took too long to answer. Try again." : OFFLINE);
  }
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null);
    if (res.status === 401) {
      clearAuthSession();
      window.location.assign("/");
    }
    const detail = extractErrorDetail(data);
    throw new ApiError(res.status, detail || "The download failed. Try again.");
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await res.blob());
  link.download =
    /filename="?([^";]+)/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  link.click();
  URL.revokeObjectURL(link.href);
}

export type ExportTarget =
  { artifact_id: string } | { conversation_id: string; message_ids?: string[] };
export function exportFile(format: "md" | "pdf" | "docx", target: ExportTarget) {
  const target_type =
    "artifact_id" in target ? "artifact" : target.message_ids ? "messages" : "conversation";
  return download("/api/export", `study.${format}`, { format, target_type, ...target });
}
export const exportData = () => download("/api/settings/export-data", "study-data.json");
export const changePassword = (current_password: string, new_password: string) =>
  request("/api/settings/change-password", {
    method: "POST",
    body: { current_password, new_password },
    keep401: true,
  });
export const deleteAccount = (current_password: string) =>
  request("/api/settings/account", { method: "DELETE", body: { current_password }, keep401: true });
