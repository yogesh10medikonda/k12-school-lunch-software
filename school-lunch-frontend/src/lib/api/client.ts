// src/lib/api/client.ts
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: {
    total?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
  };
}

export interface ApiError {
  message: string;
  code?: string;
  statusCode?: number;
  details?: Record<string, string[]>;
}

export class AppApiError extends Error {
  public statusCode: number;
  public details?: Record<string, string[]>;

  constructor(
    message: string,
    statusCode: number = 500,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const USE_MOCKS =
  process.env.NEXT_PUBLIC_USE_MOCKS === 'false' ? false : true;

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export async function simulateLatency(ms: number = 300): Promise<void> {
  if (process.env.NODE_ENV === 'test') return;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const ACTIVE_SCHOOL_STORAGE_KEY = 'nk_active_school_id';
const ACTIVE_SCHOOL_NAME_KEY = 'nk_active_school_name';

function getAuthToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      localStorage.getItem('token') ||
      localStorage.getItem('authToken') ||
      ''
    );
  } catch {
    return '';
  }
}

export function getActiveSchoolId(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(ACTIVE_SCHOOL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function getActiveSchoolName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(ACTIVE_SCHOOL_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setActiveSchoolId(
  schoolId: string | null,
  schoolName?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanId = schoolId && schoolId.trim() ? schoolId.trim() : '';
    let resolvedName: string | null = null;
    if (cleanId) {
      localStorage.setItem(ACTIVE_SCHOOL_STORAGE_KEY, cleanId);
      if (schoolName && schoolName.trim()) {
        resolvedName = schoolName.trim();
        localStorage.setItem(ACTIVE_SCHOOL_NAME_KEY, resolvedName);
      } else if (schoolName === null) {
        localStorage.removeItem(ACTIVE_SCHOOL_NAME_KEY);
      } else {
        resolvedName = localStorage.getItem(ACTIVE_SCHOOL_NAME_KEY) || null;
      }
    } else {
      localStorage.removeItem(ACTIVE_SCHOOL_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_SCHOOL_NAME_KEY);
    }
    window.dispatchEvent(
      new CustomEvent('nk:school-changed', {
        detail: { schoolId: cleanId || null, schoolName: resolvedName },
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiClient<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const { timeoutMs = 15000, signal: callerSignal, ...fetchOptions } = options;
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(fetchOptions.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (
    fetchOptions.body !== undefined &&
    !(fetchOptions.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const activeSchoolId = getActiveSchoolId();
  if (activeSchoolId && !headers.has('X-School-Id')) {
    headers.set('X-School-Id', activeSchoolId);
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    const rawText = response.status === 204 ? '' : await response.text();
    let json: Record<string, unknown> | null = null;
    if (rawText) {
      try {
        json = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        json = null;
      }
    }

    if (!response.ok) {
      if (
        response.status === 401 &&
        !endpoint.startsWith('/auth/login') &&
        !endpoint.startsWith('/auth/change-password') &&
        !endpoint.startsWith('/auth/forgot-password') &&
        !endpoint.startsWith('/auth/reset-password') &&
        !endpoint.startsWith('/auth/send-verification-otp') &&
        !endpoint.startsWith('/auth/verify-email') &&
        typeof window !== 'undefined'
      ) {
        setActiveSchoolId(null);
        window.dispatchEvent(new CustomEvent('nk:auth-expired'));
      }
      const msg =
        (typeof json?.message === 'string' && json.message) ||
        `Request failed with status ${response.status}`;
      const details = (json?.details ?? json?.errors) as
        | Record<string, string[]>
        | undefined;
      throw new AppApiError(msg, response.status, details);
    }

    if (response.status === 204 || !rawText) {
      return { success: true, data: undefined as T };
    }

    if (!json) {
      throw new AppApiError(
        'Server returned an unexpected non-JSON response.',
        response.status || 502
      );
    }

    return json as unknown as ApiResponse<T>;
  } catch (error: unknown) {
    if (error instanceof AppApiError) throw error;
    if (timedOut) {
      throw new AppApiError('Request timed out. Please try again.', 408);
    }
    const message =
      error instanceof Error ? error.message : 'Unknown network failure';
    throw new AppApiError(
      `Unable to communicate with the lunch management server: ${message}`,
      503
    );
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}
