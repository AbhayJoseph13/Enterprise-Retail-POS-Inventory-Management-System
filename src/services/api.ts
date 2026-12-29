/**
 * Typed API Client Wrapper for LEDGER POS
 * Handles authentication headers, httpOnly cookie credentials,
 * retry on transient 5xx errors, and typed responses.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  [key: string]: any;
}

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  retries?: number;
  skipAuth?: boolean;
}

class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const BASE_URL = '/api';

async function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, retries = 2, skipAuth = false, headers = {}, ...customConfig } = options;

  let url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const token = !skipAuth ? localStorage.getItem('ledger_auth_token') : null;

  const reqHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  if (token) {
    reqHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    credentials: 'include', // Sends httpOnly cookie
    headers: reqHeaders,
    ...customConfig,
  };

  let attempts = 0;
  let lastError: any = null;

  while (attempts <= retries) {
    try {
      const response = await fetch(url, config);

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({ message: response.statusText }));
        const errorMessage = errBody.message || errBody.error || `HTTP ${response.status}`;

        // Retry only on 5xx errors
        if (response.status >= 500 && attempts < retries) {
          attempts++;
          await wait(300 * Math.pow(2, attempts));
          continue;
        }

        throw new ApiError(errorMessage, response.status, errBody);
      }

      // 204 No Content
      if (response.status === 204) {
        return {} as T;
      }

      const json = await response.json();
      return json as T;
    } catch (err: any) {
      lastError = err;
      if (err instanceof ApiError) {
        throw err;
      }
      // Network error, retry if attempts remain
      if (attempts < retries) {
        attempts++;
        await wait(300 * Math.pow(2, attempts));
        continue;
      }
      throw new ApiError(err.message || 'Network request failed', 0, null);
    }
  }

  throw lastError || new ApiError('Request failed after retries', 500);
}

export const api = {
  get: <T = any>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: 'GET', ...options }),

  post: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  put: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  patch: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  delete: <T = any>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),
};

