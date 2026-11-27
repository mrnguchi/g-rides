import * as SecureStore from "expo-secure-store";
import { API_BASE_URL } from "../config/api";
import type { UserRole } from "../types/user";

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  status: string;
  roles: { role: UserRole; status: "active" | "pending" | "suspended" }[];
};
export type Channel = "email" | "phone";
export type Registration = {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
  role: UserRole;
  channel: Channel;
};
export type Challenge = {
  challengeId: string;
  channel: Channel;
  expiresAt: string;
  resendAfterSeconds: number;
};
export type PendingRegistration = {
  status: "verification_required";
  registrationToken: string;
};
type Tokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresAt: string;
};
export type Authenticated = Tokens & {
  status: "authenticated";
  user: AuthUser;
};

const storageKey = "grides.auth.session.v1";
const baseUrl = API_BASE_URL;
let tokens: Tokens | null = null;
let refreshTask: Promise<void> | null = null;
let onExpired = () => {};

type RequestOptions = {
  resource?: string;
  method?: string;
  form?: FormData;
  timeoutMs?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  body?: unknown,
  accessToken?: string,
  options?: RequestOptions,
): Promise<T> {
  if (!baseUrl)
    throw new Error(
      "The app’s server connection is not configured. Please contact support.",
    );
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? 30000,
  );
  const method = options?.method ?? (body === undefined ? "GET" : "POST");
  try {
    const response = await fetch(
      `${baseUrl}/${options?.resource ?? "auth"}/${path}`,
      {
        method,
        headers: {
          ...(__DEV__ && baseUrl.includes('.ngrok-free.') ? { 'ngrok-skip-browser-warning': 'true' } : {}),
          ...(options?.form ? {} : { "Content-Type": "application/json" }),
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body:
          options?.form ??
          (body === undefined ? undefined : JSON.stringify(body)),
        signal: controller.signal,
      },
    );
    if (response.status === 204) return undefined as T;
    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiError(
        "The server returned an unexpected response. Please try again.",
        response.status,
      );
    }
    if (!data || typeof data !== "object") {
      throw new ApiError(
        "The server returned an unexpected response. Please try again.",
        response.status,
      );
    }
    if (!response.ok)
      throw new ApiError(
        Array.isArray(data.message)
          ? data.message.join("\n")
          : data.message || "Unable to complete this request.",
        response.status,
      );
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // Log only transport metadata in Expo development; never include tokens or form values.
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.warn("[API connection]", {
        method,
        path: `/${options?.resource ?? "auth"}/${path}`,
        server: new URL(baseUrl).origin,
        reason:
          error instanceof Error ? error.message : "Network request failed",
        timedOut: controller.signal.aborted,
      });
    }
    if (controller.signal.aborted)
      throw new Error("The server took too long to respond. Please try again.");
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function save(next: Tokens) {
  // Persist the rotated token before making another authenticated request.
  await SecureStore.setItemAsync(
    storageKey,
    JSON.stringify({ server: baseUrl, tokens: next }),
  );
  tokens = next;
}

async function refresh() {
  if (!refreshTask) {
    refreshTask = (async () => {
      if (!tokens) throw new ApiError("Please sign in again.", 401);
      try {
        const next = await request<Tokens>("refresh", {
          refreshToken: tokens.refreshToken,
        });
        await save(next);
      } catch (error) {
        // A lost refresh response cannot safely be replayed: the server may have rotated it.
        await clearSession();
        onExpired();
        throw error;
      }
    })().finally(() => {
      refreshTask = null;
    });
  }
  return refreshTask;
}

export async function authenticatedRequest<T>(
  path: string,
  body?: unknown,
  options?: RequestOptions,
): Promise<T> {
  if (!tokens) throw new ApiError("Please sign in again.", 401);
  const usedToken = tokens.accessToken;
  try {
    return await request<T>(path, body, usedToken, options);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (tokens?.accessToken === usedToken) await refresh();
    try {
      return await request<T>(path, body, tokens?.accessToken, options);
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        await clearSession();
        onExpired();
      }
      throw retryError;
    }
  }
}

export function setSessionExpiredHandler(handler: () => void) {
  onExpired = handler;
}
export async function acceptSession(result: Authenticated) {
  const { accessToken, refreshToken, expiresIn, refreshExpiresAt } = result;
  await save({ accessToken, refreshToken, expiresIn, refreshExpiresAt });
}
export async function restoreSession(): Promise<AuthUser | null> {
  const raw = await SecureStore.getItemAsync(storageKey);
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw);
    if (
      stored.server !== baseUrl ||
      !stored.tokens?.refreshToken ||
      !stored.tokens?.accessToken ||
      !(Date.parse(stored.tokens.refreshExpiresAt) > Date.now())
    ) {
      await clearSession();
      return null;
    }
    tokens = stored.tokens;
  } catch {
    await clearSession();
    return null;
  }
  try {
    return await authenticatedRequest<AuthUser>("me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}
export async function clearSession() {
  tokens = null;
  await SecureStore.deleteItemAsync(storageKey);
}
export async function finishPasswordRecovery() {
  if (refreshTask) await refreshTask.catch(() => undefined);
  await clearSession();
  onExpired();
}
export async function logout() {
  if (refreshTask) await refreshTask;
  // Keep the session if the server is unreachable so logout can be retried.
  await authenticatedRequest("logout", {});
  await clearSession();
}
