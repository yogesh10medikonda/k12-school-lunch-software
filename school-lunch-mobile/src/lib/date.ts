export type ComputedExpiryStatus =
  | 'expired'
  | 'expiring_today'
  | 'expiring_soon'
  | 'valid'
  | 'none';

export interface ParsedExpiryDate {
  date: Date;
  key: string;
}

export interface ExpiryInfo {
  status: ComputedExpiryStatus;
  label: string;
  dateKey: string | null;
  isExpired: boolean;
  isToday: boolean;
  isWithin48h: boolean;
  isWithin7d: boolean;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * IST-safe expiry parser:
 * Treats calendar dates (YYYY-MM-DD) and UTC-midnight timestamps as local end-of-day
 * (23:59:59.999) so items expiring today are not flagged expired in IST.
 */
export function parseExpiryDate(value?: string | null): ParsedExpiryDate | null {
  if (!value) return null;
  const trimmed = value.trim();
  const dateOnlyMatch =
    /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    const localEndOfDay = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      23,
      59,
      59,
      999
    );
    if (Number.isNaN(localEndOfDay.getTime())) return null;
    return { date: localEndOfDay, key: `${y}-${m}-${d}` };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return { date: parsed, key: formatDateKey(parsed) };
}

export function getExpiryInfo(
  value?: string | null,
  nowMs: number = Date.now()
): ExpiryInfo {
  const parsed = parseExpiryDate(value);
  if (!parsed) {
    return {
      status: 'none',
      label: 'No expiry',
      dateKey: null,
      isExpired: false,
      isToday: false,
      isWithin48h: false,
      isWithin7d: false,
    };
  }

  const timeMs = parsed.date.getTime();
  const todayKey = formatDateKey(new Date(nowMs));
  const tomorrowKey = formatDateKey(new Date(nowMs + 24 * 60 * 60 * 1000));
  const twoDaysOutMs = nowMs + 48 * 60 * 60 * 1000;
  const sevenDaysOutMs = nowMs + 7 * 24 * 60 * 60 * 1000;

  if (timeMs < nowMs) {
    return {
      status: 'expired',
      label: `Expired (${parsed.key})`,
      dateKey: parsed.key,
      isExpired: true,
      isToday: false,
      isWithin48h: false,
      isWithin7d: false,
    };
  }

  const isToday = parsed.key === todayKey;
  const isTomorrow = parsed.key === tomorrowKey;
  const isWithin48h = timeMs <= twoDaysOutMs;
  const isWithin7d = timeMs <= sevenDaysOutMs;

  if (isToday) {
    return {
      status: 'expiring_today',
      label: 'Expires today',
      dateKey: parsed.key,
      isExpired: false,
      isToday: true,
      isWithin48h: true,
      isWithin7d: true,
    };
  }

  if (isWithin7d) {
    return {
      status: 'expiring_soon',
      label: isTomorrow ? `Tomorrow (${parsed.key})` : `Exp: ${parsed.key}`,
      dateKey: parsed.key,
      isExpired: false,
      isToday: false,
      isWithin48h,
      isWithin7d: true,
    };
  }

  return {
    status: 'valid',
    label: `Exp: ${parsed.key}`,
    dateKey: parsed.key,
    isExpired: false,
    isToday: false,
    isWithin48h: false,
    isWithin7d: false,
  };
}

export function formatDisplayDate(value?: string | null): string {
  if (!value) return '—';
  const parsed = parseExpiryDate(value);
  if (!parsed) return '—';
  return parsed.date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
