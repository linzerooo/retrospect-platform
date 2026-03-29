/**
 * API client with auth token support for Redux thunks.
 * getToken should return current access token (e.g. from store.getState().auth.token).
 */
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const BASE_PATH = `${API_BASE}/api`;

export type GetToken = () => string | null;
export type GetRefreshToken = () => string | null;

let getToken: GetToken = () => null;

type ApiAuthHandlers = {
  getRefreshToken: GetRefreshToken;
  onTokenRefreshed?: (accessToken: string, refreshToken?: string | null) => void;
  onUnauthorized?: () => void;
};

let authHandlers: ApiAuthHandlers = {
  getRefreshToken: () => localStorage.getItem('refreshToken'),
};

export function setApiTokenGetter(fn: GetToken) {
  getToken = fn;
}

export function setApiAuthHandlers(handlers: Partial<ApiAuthHandlers> & { getRefreshToken?: GetRefreshToken }) {
  authHandlers = {
    ...authHandlers,
    ...handlers,
    getRefreshToken: handlers.getRefreshToken ?? authHandlers.getRefreshToken,
  };
}

function parseErrorMessage(text: string): string {
  if (!text) return 'Request failed';
  try {
    const json = JSON.parse(text) as { message?: unknown; error?: unknown };
    if (typeof json.message === 'string' && json.message.trim()) return json.message;
    if (typeof json.error === 'string' && json.error.trim()) return json.error;
    return text;
  } catch {
    return text;
  }
}

async function tryRefreshToken(): Promise<{ accessToken: string; refreshToken?: string | null } | null> {
  const refreshToken = authHandlers.getRefreshToken?.() ?? null;
  if (!refreshToken) return null;

  const res = await fetch(`${BASE_PATH}/auth/refresh-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  const text = await res.text();
  if (!res.ok) return null;

  const data = text ? (JSON.parse(text) as { accessToken: string; refreshToken?: string }) : null;
  if (!data?.accessToken) return null;
  return { accessToken: data.accessToken, refreshToken: data.refreshToken ?? null };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retriedAfterRefresh = false
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE_PATH}${path}`, { ...options, headers });
  const text = await res.text();

  if (res.status === 401 && !retriedAfterRefresh) {
    const refreshed = await tryRefreshToken();
    if (refreshed?.accessToken) {
      authHandlers.onTokenRefreshed?.(refreshed.accessToken, refreshed.refreshToken);
      return request<T>(path, options, true);
    }
    authHandlers.onUnauthorized?.();
  }

  if (!res.ok) {
    throw new Error(parseErrorMessage(text) || res.statusText);
  }
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined as T;
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PATCH', body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
