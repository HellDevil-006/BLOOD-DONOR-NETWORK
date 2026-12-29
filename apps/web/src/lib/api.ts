import type { AuthTokens } from '@blood-donor/shared';

export function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return '/api/v1';
  }
  return 'http://localhost:4000/api/v1';
}

const ACCESS_TOKEN_KEY = 'bdn_access_token';
const REFRESH_TOKEN_KEY = 'bdn_refresh_token';
const USER_KEY = 'bdn_user';

export function getStoredTokens(): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  if (typeof window === 'undefined') return { accessToken: null, refreshToken: null };
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function saveAuthSession(tokens: AuthTokens): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

function safeParseJson(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  const res = await fetch(`${getApiBase()}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    clearAuthSession();
    return null;
  }

  const tokens = (await res.json()) as AuthTokens;
  saveAuthSession(tokens);
  return tokens.accessToken;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const apiBase = getApiBase();
  const { accessToken } = getStoredTokens();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let res = await fetch(`${apiBase}${path}`, { ...init, headers });

  if (res.status === 401 && accessToken) {
    const nextToken = await tryRefreshToken();
    if (nextToken) {
      headers.set('Authorization', `Bearer ${nextToken}`);
      res = await fetch(`${apiBase}${path}`, { ...init, headers });
    }
  }

  const text = await res.text();
  const data = safeParseJson(text);

  if (!res.ok) {
    const message =
      (data && typeof data.message === 'string' && data.message) ||
      (Array.isArray(data?.message) ? data.message.join(', ') : null) ||
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }

  if (text && data === null) {
    throw new ApiError('Unexpected non-JSON response from server', res.status);
  }

  return data as T;
}
