import { ApiResponse, AppError } from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001/api';

let authToken: string | null = null;

export function setAuthToken(token: string) {
  authToken = token;
  if (typeof window !== 'undefined') {
    localStorage.setItem('auth_token', token);
  }
}

export function getAuthToken(): string | null {
  if (authToken) return authToken;

  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('auth_token');
    if (stored) {
      authToken = stored;
      return stored;
    }
  }

  return null;
}

export function clearAuthToken() {
  authToken = null;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('auth_token');
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean>;
  timeout?: number;
}

export async function apiCall<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    params,
    timeout = 10000,
    headers: customHeaders = {},
    ...rest
  } = options;

  let url = `${API_BASE_URL}${path}`;

  if (params) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      query.append(key, String(value));
    });
    url += `?${query.toString()}`;
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...customHeaders,
  };

  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      headers,
      signal: controller.signal,
      ...rest,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error: AppError = new Error(`HTTP ${response.status}`);
      error.status = response.status;

      try {
        const data = (await response.json()) as ApiResponse<unknown>;
        if (data.error) {
          error.code = data.error.code;
          error.message = data.error.message;
        }
      } catch {
        error.message = response.statusText || 'Unknown error';
      }

      throw error;
    }

    const data = (await response.json()) as ApiResponse<T>;

    if (!data.success) {
      const error: AppError = new Error(data.error?.message || 'API Error');
      error.code = data.error?.code;
      throw error;
    }

    return data.data as T;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      const networkError: AppError = new Error('Network error - check your connection');
      networkError.code = 'NETWORK_ERROR';
      throw networkError;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      const timeoutError: AppError = new Error('Request timeout');
      timeoutError.code = 'TIMEOUT';
      throw timeoutError;
    }

    throw error;
  }
}

export async function apiGet<T>(
  path: string,
  options?: Omit<RequestOptions, 'method' | 'body'>
): Promise<T> {
  return apiCall<T>(path, {
    ...options,
    method: 'GET',
  });
}

export async function apiPost<T>(
  path: string,
  body?: Record<string, unknown>,
  options?: Omit<RequestOptions, 'method' | 'body'>
): Promise<T> {
  return apiCall<T>(path, {
    ...options,
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export async function apiPut<T>(
  path: string,
  body?: Record<string, unknown>,
  options?: Omit<RequestOptions, 'method' | 'body'>
): Promise<T> {
  return apiCall<T>(path, {
    ...options,
    method: 'PUT',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export async function apiPatch<T>(
  path: string,
  body?: Record<string, unknown>,
  options?: Omit<RequestOptions, 'method' | 'body'>
): Promise<T> {
  return apiCall<T>(path, {
    ...options,
    method: 'PATCH',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export async function apiDelete<T>(
  path: string,
  options?: Omit<RequestOptions, 'method' | 'body'>
): Promise<T> {
  return apiCall<T>(path, {
    ...options,
    method: 'DELETE',
  });
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unknown error occurred';
}
