import {
  applyPreferences,
  normalizePreferences,
  readPreferences,
  type Preferences,
} from "@/lib/preferences";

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

export interface SignUpInput {
  email: string;
  password: string;
  display_name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ApiErrorBody {
  status: number;
  detail: string;
}

export class ApiError extends Error implements ApiErrorBody {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const TOKEN_KEY = "sc_token";
const TOKEN_EXPIRY_KEY = "sc_expires_at";
const USER_KEY = "sc_user";
const MOCK_USERS_KEY = "sc_mock_users";
const API_BASE_URL = import.meta.env["VITE_API_BASE_URL"] || "";
const USE_MOCK = import.meta.env["VITE_USE_MOCK"] !== "false";
const TOKEN_LIFETIME_SECONDS = 60 * 60;

interface MockAccount {
  user: AuthUser;
  password_digest: string;
}

type MockHandler<T> = (headers: Headers) => Promise<T> | T;

async function request<T>(path: string, init: RequestInit, mockHandler: MockHandler<T>): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  if (USE_MOCK) {
    await new Promise((resolve) => window.setTimeout(resolve, 180));
    try {
      return await mockHandler(headers);
    } catch (error) {
      handleUnauthorized(error);
      throw error;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Network unavailable");
  }

  if (!response.ok) {
    const errorBody = await readErrorBody(response);
    const error = new ApiError(response.status, errorBody.detail);
    handleUnauthorized(error);
    throw error;
  }

  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export function signUp(input: SignUpInput): Promise<AuthSession> {
  return request<AuthSession>(
    "/api/auth/signup",
    { method: "POST", body: JSON.stringify(input) },
    () => mockSignUp(input),
  );
}

export function login(input: LoginInput): Promise<AuthSession> {
  return request<AuthSession>(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify(input) },
    () => mockLogin(input),
  );
}

export async function logout(): Promise<void> {
  try {
    await request<void>("/api/auth/logout", { method: "POST" }, () => undefined);
  } finally {
    clearAuthSession();
  }
}

export function getCurrentUser(): Promise<AuthUser> {
  return request<AuthUser>("/api/auth/me", { method: "GET" }, (headers) => mockCurrentUser(headers));
}

export function getSettings(): Promise<Settings> {
  return request<Settings>("/api/settings", { method: "GET" }, (headers) => mockGetSettings(headers));
}

export function updateSettings(update: Partial<Settings>): Promise<Settings> {
  return request<Settings>(
    "/api/settings",
    { method: "PUT", body: JSON.stringify(update) },
    (headers) => mockUpdateSettings(headers, update),
  );
}

export function storeAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, session.access_token);
    window.localStorage.setItem(
      TOKEN_EXPIRY_KEY,
      String(Date.now() + Math.max(0, session.expires_in) * 1000),
    );
    window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
  } catch {
    // Sign-in remains in memory for the current page view if storage is unavailable.
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const expiry = Number(window.localStorage.getItem(TOKEN_EXPIRY_KEY));
    if (token && Number.isFinite(expiry) && expiry > 0 && expiry <= Date.now()) {
      clearAuthSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getTokenExpiresAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(TOKEN_EXPIRY_KEY);
    if (!value) return null;
    const expiry = Number(value);
    return Number.isFinite(expiry) && expiry > 0 ? expiry : null;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(TOKEN_EXPIRY_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // Nothing else to clear when browser storage is unavailable.
  }
}

async function mockSignUp(input: SignUpInput): Promise<AuthSession> {
  const email = input.email.trim().toLowerCase();
  const displayName = input.display_name.trim();
  validateCredentials(email, input.password);
  if (!displayName) throw new ApiError(422, "Display name is required.");
  const accounts = readMockAccounts();
  if (accounts.some((account) => account.user.email === email)) {
    throw new ApiError(409, "An account already exists for this email.");
  }
  const user: AuthUser = {
    id: createId(),
    email,
    display_name: displayName,
    created_at: new Date().toISOString(),
  };
  accounts.push({ user, password_digest: await digestPassword(input.password) });
  writeMockAccounts(accounts);
  return makeSession(user);
}

async function mockLogin(input: LoginInput): Promise<AuthSession> {
  const email = input.email.trim().toLowerCase();
  validateCredentials(email, input.password);
  const account = readMockAccounts().find((item) => item.user.email === email);
  const digest = await digestPassword(input.password);
  if (!account || account.password_digest !== digest) {
    throw new ApiError(401, "Email or password is incorrect.");
  }
  return makeSession(account.user);
}

function mockCurrentUser(headers: Headers): AuthUser {
  return requireCurrentUser(headers);
}

function mockGetSettings(headers: Headers): Settings {
  const user = requireCurrentUser(headers);
  return readStoredSettings(user.id) ?? {
    email: user.email,
    display_name: user.display_name,
    ...readPreferences(),
  };
}

function mockUpdateSettings(headers: Headers, patch: Partial<Settings>): Settings {
  const user = requireCurrentUser(headers);
  const current = mockGetSettings(headers);
  const preferences = normalizePreferences({ ...current, ...patch });
  const updated: Settings = {
    ...current,
    ...patch,
    email: typeof patch.email === "string" ? patch.email.trim().toLowerCase() : current.email,
    display_name: typeof patch.display_name === "string" ? patch.display_name.trim() : current.display_name,
    ...preferences,
  };
  if (!updated.email || !updated.display_name) throw new ApiError(422, "Email and display name are required.");
  saveStoredSettings(user.id, updated);
  const updatedUser = { ...user, email: updated.email, display_name: updated.display_name };
  saveCurrentUser(updatedUser);
  updateMockAccountUser(updatedUser);
  applyPreferences(preferences);
  return updated;
}

function requireCurrentUser(headers: Headers): AuthUser {
  const authorization = headers.get("Authorization");
  const bearer = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  const token = typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);
  const user = readCurrentUser();
  if (!bearer || !token || bearer !== token || !user) {
    throw new ApiError(401, "Sign in to continue.");
  }
  return user;
}

function validateCredentials(email: string, password: string): void {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    throw new ApiError(422, "Please provide a valid email and a password of at least 8 characters.");
  }
}

function makeSession(user: AuthUser): AuthSession {
  return {
    access_token: createId(),
    token_type: "Bearer",
    expires_in: TOKEN_LIFETIME_SECONDS,
    user,
  };
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `sc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function digestPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readMockAccounts(): MockAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(MOCK_USERS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isMockAccount) : [];
  } catch {
    return [];
  }
}

function isMockAccount(value: unknown): value is MockAccount {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const user = record["user"];
  if (user === null || typeof user !== "object") return false;
  const userRecord = user as Record<string, unknown>;
  return typeof userRecord["id"] === "string"
    && typeof userRecord["email"] === "string"
    && typeof userRecord["display_name"] === "string"
    && typeof userRecord["created_at"] === "string"
    && typeof record["password_digest"] === "string";
}

function writeMockAccounts(accounts: MockAccount[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(accounts));
  } catch {
    throw new ApiError(0, "Browser storage is unavailable.");
  }
}

function readCurrentUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(USER_KEY) ?? "null");
    return isAuthUser(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isAuthUser(value: unknown): value is AuthUser {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record["id"] === "string"
    && typeof record["email"] === "string"
    && typeof record["display_name"] === "string"
    && typeof record["created_at"] === "string";
}

function saveCurrentUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // The current page can continue to use its in-memory user.
  }
}

function readStoredSettings(userId: string): Settings | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(settingsKey(userId)) ?? "null");
    if (parsed === null || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record["email"] !== "string" || typeof record["display_name"] !== "string") return null;
    return { email: record["email"], display_name: record["display_name"], ...normalizePreferences(record) };
  } catch {
    return null;
  }
}

function saveStoredSettings(userId: string, settings: Settings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(settingsKey(userId), JSON.stringify(settings));
  } catch {
    throw new ApiError(0, "Browser storage is unavailable.");
  }
}

function settingsKey(userId: string): string {
  return `sc_settings_${userId}`;
}

function updateMockAccountUser(user: AuthUser): void {
  const accounts = readMockAccounts();
  const accountIndex = accounts.findIndex((account) => account.user.id === user.id);
  const account = accounts[accountIndex];
  if (account && accountIndex >= 0) {
    accounts[accountIndex] = { ...account, user };
    writeMockAccounts(accounts);
  }
}

async function readErrorBody(response: Response): Promise<ApiErrorBody> {
  try {
    const parsed: unknown = await response.json();
    if (parsed !== null && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      const detail = typeof record["detail"] === "string"
        ? record["detail"]
        : typeof record["message"] === "string" ? record["message"] : response.statusText;
      return { status: response.status, detail };
    }
  } catch {
    // Fall through to the HTTP status text.
  }
  return { status: response.status, detail: response.statusText || "Request failed" };
}

function handleUnauthorized(error: unknown): void {
  if (!(error instanceof ApiError) || error.status !== 401) return;
  clearAuthSession();
  if (typeof window !== "undefined" && window.location.pathname !== "/") {
    window.location.assign("/");
  }
}