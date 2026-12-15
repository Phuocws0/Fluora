import { Platform } from "react-native";
import { getAccessToken } from "./session";
import { translateApiError } from "../features/i18n/translations";

const defaultHost =
  Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";
export const apiBaseUrl = (process.env.EXPO_PUBLIC_API_URL ?? defaultHost).replace(
  /\/$/,
  "",
);

type ErrorResponse = { error?: { code?: string; message?: string } };

type UnauthorizedHandler = (rejectedToken: string) => void | Promise<void>;

let unauthorizedHandler: UnauthorizedHandler | undefined;
let healthCheck: Promise<void> | null = null;
let lastHealthyAt = 0;
let wakingServer = false;
const wakeListeners = new Set<() => void>();
export const isServerWaking = () => wakingServer;
export function subscribeServerWake(listener: () => void) {
  wakeListeners.add(listener);
  return () => { wakeListeners.delete(listener); };
}

// Wait for the read-only health probe. Never replay an account mutation.
async function wakeCloudServer() {
  if (!apiBaseUrl.startsWith("https://") || Date.now() - lastHealthyAt < 600000) return;
  if (!healthCheck) {
    wakingServer = true;
    wakeListeners.forEach(listener => listener());
    healthCheck = Promise.resolve().then(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90000);
      try {
        const response = await fetch(`${apiBaseUrl}/health`, { signal: controller.signal });
        if (!response.ok) throw new Error("health unavailable");
        const data = await response.json();
        if (data.status !== "ok" || data.database !== "ok") throw new Error("database unavailable");
        lastHealthyAt = Date.now();
      } catch {
        throw new ApiError("The server is still starting or unavailable. Please try again shortly.");
      } finally {
        clearTimeout(timer);
        healthCheck = null;
        wakingServer = false;
        wakeListeners.forEach(listener => listener());
      }
    });
  }
  await healthCheck;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(translateApiError(message, code));
    this.name = "ApiError";
  }
}

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler,
): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = undefined;
  };
}

async function requestJson<T>(path: string, init?: RequestInit, timeoutMs = 15000, expectedSessionToken?: string | null, externalSignal?: AbortSignal): Promise<T> {
  let response: Response;
  let payload: unknown;
  if (externalSignal?.aborted) throw new ApiError("Request cancelled.", undefined, "REQUEST_ABORTED");
  await wakeCloudServer();
  if (externalSignal?.aborted) throw new ApiError("Request cancelled.", undefined, "REQUEST_ABORTED");
  const accessToken = await getAccessToken();
  if (externalSignal?.aborted) throw new ApiError("Request cancelled.", undefined, "REQUEST_ABORTED");
  if (expectedSessionToken !== undefined && accessToken !== expectedSessionToken) {
    throw new ApiError("Your session changed. Please try again.", 401, "SESSION_CHANGED");
  }
  const headers = new Headers(init?.headers);
  if (init?.body !== undefined && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    response = await fetch(`${apiBaseUrl}/api${path}`, { ...init, headers, signal: controller.signal });
    payload = response.ok ? await response.json() : await response.json().catch(() => ({}));
  } catch {
    lastHealthyAt = 0;
    if (externalSignal?.aborted) throw new ApiError("Request cancelled.", undefined, "REQUEST_ABORTED");
    throw new ApiError(
      "Could not reach Fluora. Check your connection and that the backend is running, then try again.",
    );
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromCaller);
  }

  if (!response.ok) {
    const body = (payload ?? {}) as ErrorResponse;
    const error = new ApiError(
      body.error?.message ?? "The request could not be completed.",
      response.status,
      body.error?.code,
    );
    if (
      response.status === 401 &&
      body.error?.code === "UNAUTHORIZED" &&
      accessToken &&
      unauthorizedHandler
    ) {
      try {
        await unauthorizedHandler(accessToken);
      } catch {
        // Preserve the API error even if local session cleanup fails.
      }
    }
    throw error;
  }

  return payload as T;
}

export function getJson<T>(path: string, expectedSessionToken?: string): Promise<T> {
  return requestJson<T>(path, undefined, undefined, expectedSessionToken);
}

export function postJson<T>(path: string, body: unknown, timeoutMs?: number, expectedSessionToken?: string | null, signal?: AbortSignal): Promise<T> {
  return requestJson<T>(path, { method: "POST", body: JSON.stringify(body) }, timeoutMs, expectedSessionToken, signal);
}

export function patchJson<T>(path: string, body: unknown, timeoutMs?: number, expectedSessionToken?: string | null): Promise<T> {
  return requestJson<T>(path, { method: "PATCH", body: JSON.stringify(body) }, timeoutMs, expectedSessionToken);
}

export function putJson<T>(path: string, body: unknown, expectedSessionToken?: string | null): Promise<T> {
  return requestJson<T>(path, { method: "PUT", body: JSON.stringify(body) }, undefined, expectedSessionToken);
}

export function deleteJson<T>(path: string, body?: unknown, expectedSessionToken?: string | null): Promise<T> {
  return requestJson<T>(path, {
    method: "DELETE",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  }, undefined, expectedSessionToken);
}
