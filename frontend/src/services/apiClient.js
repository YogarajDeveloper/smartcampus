/**
 * Thin fetch wrapper for the SmartCampus API.
 * - Adds the JWT access token.
 * - On 401, refreshes the token once (rotating refresh token) and retries.
 * - Throws ApiError with {status, message, fieldErrors, details} from the backend's error shape.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8080").replace(/\/$/, "");
const TOKENS_KEY = "smartcampus_tokens_v2";

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}, details = []) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors || {};
    this.details = details || [];
  }
}

let tokens = (() => {
  try {
    return JSON.parse(localStorage.getItem(TOKENS_KEY)) || null;
  } catch {
    return null;
  }
})();
let refreshing = null;
const listeners = new Set();

export function getTokens() {
  return tokens;
}

export function setTokens(next) {
  tokens = next;
  try {
    if (next) localStorage.setItem(TOKENS_KEY, JSON.stringify(next));
    else localStorage.removeItem(TOKENS_KEY);
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l(next));
}

/** Notified when tokens change (e.g. refresh failed -> null = logged out). */
export function onTokensChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function parse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function refreshTokens() {
  if (!tokens?.refreshToken) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
        });
        if (!res.ok) {
          setTokens(null);
          return false;
        }
        const data = await res.json();
        setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();
  }
  return refreshing;
}

export async function request(path, { method = "GET", body, query, raw = false, auth = true, retry = true } = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });
  const headers = {};
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (auth && tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;

  let response;
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, `Cannot reach the backend server at ${API_BASE_URL}. Make sure it is running.`);
  }

  if (response.status === 401 && auth && retry && tokens?.refreshToken) {
    if (await refreshTokens()) return request(path, { method, body, query, raw, auth, retry: false });
  }
  if (!response.ok) {
    const data = await parse(response);
    throw new ApiError(response.status, data?.message || `Request failed (${response.status})`, data?.fieldErrors, data?.details);
  }
  if (raw) return response;
  if (response.status === 204) return null;
  return parse(response);
}

/** Download a binary endpoint (Excel/PDF) and save it with the server-provided filename. */
export async function download(path, query, fallbackName = "download") {
  const res = await request(path, { query, raw: true });
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const match = /filename="?([^";]+)"?/.exec(cd);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = match ? match[1] : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const api = {
  get: (path, query) => request(path, { query }),
  post: (path, body) => request(path, { method: "POST", body: body ?? {} }),
  put: (path, body) => request(path, { method: "PUT", body }),
  patch: (path, body) => request(path, { method: "PATCH", body }),
  del: (path) => request(path, { method: "DELETE" }),
  upload: (path, formData) => request(path, { method: "POST", body: formData }),
};
