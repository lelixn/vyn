"use client";

export class ApiError extends Error {
  constructor(message: string, public code: string, public status: number, public details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null) as { data?: T; error?: { code: string; message: string; details?: unknown } } | null;
  if (!response.ok || !payload) {
    throw new ApiError(payload?.error?.message ?? "Request failed", payload?.error?.code ?? "UNKNOWN", response.status, payload?.error?.details);
  }
  return payload.data as T;
}

export function postJson<T>(url: string, body: unknown, method: "POST" | "PATCH" | "DELETE" = "POST") {
  return apiFetch<T>(url, { method, body: JSON.stringify(body) });
}
