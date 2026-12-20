// src/lib/analytics.ts
import { apiClient } from '@/lib/api/client';

export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type TrackedEventName =
  | 'cta_click'
  | 'contact_submit'
  | 'sign_up'
  | 'login'
  | 'first_menu_created'
  | 'sample_data_loaded'
  | 'feedback_submitted';

type SafeEventParams = Record<string, string | number | boolean | undefined>;

const UTM_STORAGE_KEY = 'nk_utm_params';

type UtmParams = {
  source?: string;
  medium?: string;
  campaign?: string;
};

function getStoredUtmParams(): UtmParams {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as UtmParams;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function captureUtmParams(): UtmParams {
  if (typeof window === 'undefined') return {};
  const urlParams = new URLSearchParams(window.location.search);
  const urlSource = urlParams.get('utm_source')?.trim() || undefined;
  const urlMedium = urlParams.get('utm_medium')?.trim() || undefined;
  const urlCampaign = urlParams.get('utm_campaign')?.trim() || undefined;

  if (urlSource || urlMedium || urlCampaign) {
    const next: UtmParams = {
      source: urlSource,
      medium: urlMedium,
      campaign: urlCampaign,
    };
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota/privacy restrictions
    }
    return next;
  }

  return getStoredUtmParams();
}

export function trackEvent(
  eventName: TrackedEventName,
  params: SafeEventParams = {}
): void {
  if (typeof window === 'undefined') return;
  captureUtmParams();
  if (GA_MEASUREMENT_ID && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

/**
 * Mirrors key product events to MongoDB so Admin Dashboard reports stay accurate
 * even when visitors block GA4 scripts. Fails silently so UX is never blocked.
 */
export async function logProductEvent(
  eventName: TrackedEventName,
  options: {
    source?: string;
    role?: string;
    path?: string;
    meta?: SafeEventParams;
  } = {}
): Promise<void> {
  trackEvent(eventName, { ...options.meta, role: options.role });
  if (typeof window === 'undefined') return;

  const utm = captureUtmParams();
  const utmSource = options.source || utm.source || 'direct';

  try {
    await apiClient('/events', {
      method: 'POST',
      timeoutMs: 5000,
      body: JSON.stringify({
        eventName,
        source: utmSource,
        utmMedium: utm.medium,
        utmCampaign: utm.campaign,
        role: options.role,
        path: options.path || window.location.pathname,
        meta: options.meta,
      }),
    });
  } catch {
    // Non-blocking analytics call
  }
}
