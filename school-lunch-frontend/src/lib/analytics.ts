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

export function trackEvent(
  eventName: TrackedEventName,
  params: SafeEventParams = {}
): void {
  if (typeof window === 'undefined') return;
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

  const urlParams = new URLSearchParams(window.location.search);
  const utmSource =
    options.source || urlParams.get('utm_source') || 'direct';

  try {
    await apiClient('/events', {
      method: 'POST',
      timeoutMs: 5000,
      body: JSON.stringify({
        eventName,
        source: utmSource,
        utmMedium: urlParams.get('utm_medium') || undefined,
        utmCampaign: urlParams.get('utm_campaign') || undefined,
        role: options.role,
        path: options.path || window.location.pathname,
        meta: options.meta,
      }),
    });
  } catch {
    // Non-blocking analytics call
  }
}
