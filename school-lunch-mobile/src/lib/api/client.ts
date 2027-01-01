import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'nk_auth_token';
const ACTIVE_SCHOOL_ID_KEY = 'nk_active_school_id';
const ACTIVE_SCHOOL_NAME_KEY = 'nk_active_school_name';

export function getApiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error(
      'Missing EXPO_PUBLIC_API_URL. Set it in school-lunch-mobile/.env (see .env.example).'
    );
  }
  return raw.replace(/\/+$/, '');
}

// ---------------------------------------------------------------------------
// Secure storage helper (expo-secure-store on native, localStorage on web)
// ---------------------------------------------------------------------------

async function getStoredItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof globalThis.localStorage !== 'undefined'
        ? globalThis.localStorage.getItem(key)
        : null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setStoredItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore web storage errors
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteStoredItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.removeItem(key);
      }
    } catch {
      // Ignore web storage errors
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore missing/locked store errors
  }
}

export async function getAuthToken(): Promise<string | null> {
  return getStoredItem(TOKEN_KEY);
}

export async function setAuthToken(token: string): Promise<void> {
  await setStoredItem(TOKEN_KEY, token);
}

export async function clearAuthToken(): Promise<void> {
  await deleteStoredItem(TOKEN_KEY);
}

export async function getActiveSchoolId(): Promise<string | null> {
  return getStoredItem(ACTIVE_SCHOOL_ID_KEY);
}

export async function getActiveSchoolName(): Promise<string | null> {
  return getStoredItem(ACTIVE_SCHOOL_NAME_KEY);
}

export async function setActiveSchool(
  schoolId: string | null,
  schoolName?: string | null
): Promise<void> {
  if (schoolId) {
    await setStoredItem(ACTIVE_SCHOOL_ID_KEY, schoolId);
    if (schoolName) {
      await setStoredItem(ACTIVE_SCHOOL_NAME_KEY, schoolName);
    } else {
      await deleteStoredItem(ACTIVE_SCHOOL_NAME_KEY);
    }
  } else {
    await deleteStoredItem(ACTIVE_SCHOOL_ID_KEY);
    await deleteStoredItem(ACTIVE_SCHOOL_NAME_KEY);
  }
}

export async function clearActiveSchool(): Promise<void> {
  await setActiveSchool(null, null);
}

// ---------------------------------------------------------------------------
// Auth-expired callback registry (replaces window.dispatchEvent)
// ---------------------------------------------------------------------------

type AuthExpiredListener = () => void;
const authExpiredListeners = new Set<AuthExpiredListener>();

export function onAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
}

function emitAuthExpired(): void {
  authExpiredListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  });
}

// ---------------------------------------------------------------------------
// API error & response envelope
// ---------------------------------------------------------------------------

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiMeta {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  [key: string]: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: ApiMeta;
}

export class AppApiError extends Error {
  status: number;
  code: string;
  details: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details: ApiErrorDetail[] = []
  ) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions extends RequestInit {
  skipAuthExpiredEvent?: boolean;
}

export async function apiClient<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const { skipAuthExpiredEvent = false, ...fetchOptions } = options;
  const baseUrl = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${normalizedEndpoint}`;

  const [token, activeSchoolId] = await Promise.all([
    getAuthToken(),
    getActiveSchoolId(),
  ]);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (activeSchoolId) {
    headers['X-School-Id'] = activeSchoolId;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers,
    });
  } catch (error) {
  console.error('API NETWORK ERROR:', error);

  throw new AppApiError(
    'Unable to reach the NutriKitchen server. Check your internet connection and try again.',
    0,
    'NETWORK_ERROR'
  );
}

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthExpiredEvent) {
      emitAuthExpired();
    }

    const message =
      (typeof payload?.message === 'string' && payload.message) ||
      `Request failed with status ${response.status}.`;
    const code =
      (typeof payload?.code === 'string' && payload.code) || 'API_ERROR';
    const details = Array.isArray(payload?.details)
      ? (payload.details as ApiErrorDetail[])
      : [];

    throw new AppApiError(message, response.status, code, details);
  }

  return (payload ?? {
    success: true,
    message: 'OK',
    data: null as T,
  }) as unknown as ApiResponse<T>;
}
