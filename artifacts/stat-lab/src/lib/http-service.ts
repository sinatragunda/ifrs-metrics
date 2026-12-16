import { publishHttpError } from '@/lib/http-error-store';
import { requestHttpAuth } from '@/lib/http-auth-store';
import { beginHttpRequest, endHttpRequest } from '@/lib/http-loading-store';
import { showErrorPopup } from '@/lib/status-popup-store';

export type TokenGetter = () => Promise<string | null | undefined> | string | null | undefined;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpRequestOptions = Omit<RequestInit, 'method' | 'body'> & {
  method?: HttpMethod;
  body?: unknown;
  auth?: boolean;
  query?: Record<string, string | number | boolean | null | undefined>;
  /** When false, failed requests are not shown in the global status popup / banner. */
  notifyError?: boolean;
  /** When false, the request does not show the global loading overlay. */
  showLoading?: boolean;
};

function notifyRequestFailure(message: string, status?: number, url?: string) {
  publishHttpError({ message, status, url });
  showErrorPopup(message, status ? `Request failed · ${status}` : 'Request failed');
}

export class HttpError extends Error {
  readonly name = 'HttpError';
  readonly status: number;
  readonly statusText: string;
  readonly data: unknown;
  readonly url: string;
  readonly requireLogin: boolean;

  constructor(response: Response, data: unknown, url: string) {
    const detail =
      typeof data === 'string' && data.trim()
        ? data.trim()
        : data && typeof data === 'object' && 'message' in data && typeof (data as { message: unknown }).message === 'string'
          ? (data as { message: string }).message
          : `${response.status} ${response.statusText}`;
    super(`HTTP ${detail}`);
    this.status = response.status;
    this.statusText = response.statusText;
    this.data = data;
    this.url = url;
    this.requireLogin = response.status === 401 || readsRequireLogin(data);
  }
}

function readsRequireLogin(data: unknown): boolean {
  if (!data || typeof data !== 'object') {
    return typeof data === 'string' && /require[_ ]?login/i.test(data);
  }
  const record = data as Record<string, unknown>;
  if (record.requireLogin === true || record.require_login === true) return true;
  const markers = [record.errors, record.message, record.error, record.code];
  return markers.some((value) => typeof value === 'string' && /require[_ ]?login/i.test(value));
}

function readApiUrl() {
  const configured = String(import.meta.env.IFFR_METRICS_API_URL ?? '').trim().replace(/\/+$/, '');
  return configured || 'http://localhost:8000';
}

function buildUrl(baseUrl: string, path: string, query?: HttpRequestOptions['query']) {
  const normalizedPath = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const url = new URL(normalizedPath);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return null;
  const text = await response.text();
  if (!text) return null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json') || text.trimStart().startsWith('{') || text.trimStart().startsWith('[')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export class HttpService {
  private tokenGetter: TokenGetter | null = null;
  private cachedToken: string | null = null;
  private sessionId: string | null = null;

  get apiUrl() {
    return readApiUrl();
  }

  get hasAuthToken() {
    return Boolean(this.cachedToken || this.tokenGetter);
  }

  /** True only when a concrete bearer token is cached (not merely a token getter). */
  get cachedAuthToken() {
    return this.cachedToken;
  }

  get currentSessionId() {
    return this.sessionId;
  }

  setTokenGetter(getter: TokenGetter | null) {
      this.tokenGetter = getter;
  }

  setSessionId(sessionId: string | null | undefined) {
    const next = typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim() : null;
    this.sessionId = next;
  }

  /** Stores a concrete bearer token and keeps httpService authenticated. */
  setAuthToken(token: string | null | undefined) {
    const next = typeof token === 'string' && token.trim() ? token.trim() : null;
    this.cachedToken = next;
    if (next) {
      this.tokenGetter = async () => this.cachedToken;
    }
  }

  clearAuthToken() {
    this.cachedToken = null;
    this.tokenGetter = null;
    this.sessionId = null;
  }

  async request<T = unknown>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    const {
      method = 'GET',
      body,
      auth = true,
      notifyError = false,
      showLoading = true,
      query,
      headers: headersInit,
      ...init
    } = options;
    const url = buildUrl(this.apiUrl, path, query);
    const performRequest = async (allowAuthRetry: boolean): Promise<T> => {
    const headers = new Headers(headersInit);

      if (auth && !headers.has('Authorization')) {
        let token = this.cachedToken;
        if (!token && this.tokenGetter) {
          token = (await this.tokenGetter()) || null;
          if (token) this.cachedToken = token;
        }
        if (token) headers.set('Authorization', `Bearer ${token}`);
      }

      let requestBody: BodyInit | undefined;
      if (body !== undefined && body !== null) {
        if (body instanceof FormData || body instanceof Blob || typeof body === 'string') {
          requestBody = body;
        } else {
          if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
          requestBody = JSON.stringify(body);
        }
      }

      if (!headers.has('Accept')) headers.set('Accept', 'application/json');

      const response = await fetch(url, {
        ...init,
        method,
        headers,
        body: requestBody,
      });

      const data = await parseBody(response);
      if (!response.ok) {
        const error = new HttpError(response, data, url);
        // Unauthenticated calls must not open the global login popup.
        if (auth && error.requireLogin && allowAuthRetry) {
          // Drop the global loader while the sign-in dialog is open so it isn't covered.
          if (showLoading) endHttpRequest();
          try {
            await requestHttpAuth();
          } finally {
            if (showLoading) beginHttpRequest();
          }
          return performRequest(false);
        }
        if (notifyError) {
          notifyRequestFailure(error.message.replace(/^HTTP\s+/, ''), error.status, error.url);
        }
        throw error;
      }
      return data as T;
    };

    if (showLoading) beginHttpRequest();
    try {
      return await performRequest(true);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      const message = error instanceof Error ? error.message : 'Network request failed.';
      if (notifyError) notifyRequestFailure(message, undefined, url);
      throw error instanceof Error ? error : new Error(message);
    } finally {
      if (showLoading) endHttpRequest();
    }
  }

  get<T = unknown>(path: string, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T = unknown>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  put<T = unknown>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  patch<T = unknown>(path: string, body?: unknown, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  delete<T = unknown>(path: string, options?: Omit<HttpRequestOptions, 'method' | 'body'>) {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const httpService = new HttpService();
