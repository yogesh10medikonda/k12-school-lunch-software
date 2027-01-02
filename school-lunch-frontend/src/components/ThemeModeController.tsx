'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export type NkTheme = 'dark' | 'light';

const STORAGE_KEY = 'nk-theme';

const MARKETING_PREFIXES = [
  '/about',
  '/blog',
  '/careers',
  '/clients',
  '/contact',
  '/faqs',
  '/privacy-terms',
  '/services',
  '/testimonials',
];

function classifyPage(pathname: string): 'landing' | 'marketing' | 'auth' | 'dashboard' {
  const lp = (pathname || '/').toLowerCase();
  if (lp === '/' || lp === '') return 'landing';
  if (
    lp.indexOf('/login') !== -1 ||
    lp.indexOf('/signin') !== -1 ||
    lp.indexOf('/sign-in') !== -1 ||
    lp.indexOf('/register') !== -1 ||
    lp.indexOf('/onboarding') !== -1 ||
    lp.indexOf('/forgot') !== -1 ||
    lp.indexOf('/reset') !== -1 ||
    lp.indexOf('/auth') !== -1
  ) {
    return 'auth';
  }
  for (let i = 0; i < MARKETING_PREFIXES.length; i++) {
    const p = MARKETING_PREFIXES[i];
    if (lp === p || lp.indexOf(p + '/') === 0) return 'marketing';
  }
  return 'dashboard';
}

function readStoredTheme(): NkTheme {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function applyTheme(pathname: string, theme: NkTheme) {
  const root = document.documentElement;
  const page = classifyPage(pathname);
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-nk-theme', theme);
  root.setAttribute('data-nk-route', page === 'landing' ? 'landing' : 'app');
  root.setAttribute('data-nk-page', page);
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  root.classList.toggle('nk-dark', theme === 'dark');
  root.classList.toggle('nk-light', theme === 'light');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#07090d' : '#f4f7f9');
  }
}

export function ThemeModeController() {
  const pathname = usePathname() || '/';
  const [theme, setTheme] = useState<NkTheme>('dark');

  useEffect(() => {
    const initial = readStoredTheme();
    setTheme(initial);
    applyTheme(pathname, initial);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
        applyTheme(window.location.pathname || '/', e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    applyTheme(pathname, theme);
  }, [pathname, theme]);

  const choose = (next: NkTheme) => {
    setTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    applyTheme(pathname, next);
    window.dispatchEvent(new CustomEvent('nk-theme-change', { detail: next }));
  };

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="nk-theme-switch"
      style={{
        position: 'fixed',
        right: '18px',
        bottom: '18px',
        zIndex: 2147483000,
        display: 'inline-flex',
        alignItems: 'center',
      }}
    >
      <button
        type="button"
        className="nk-theme-btn"
        data-active={theme === 'light' ? 'true' : 'false'}
        aria-pressed={theme === 'light'}
        onClick={() => choose('light')}
        title="Switch to Light Mode"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
        <span>Light</span>
      </button>
      <button
        type="button"
        className="nk-theme-btn"
        data-active={theme === 'dark' ? 'true' : 'false'}
        aria-pressed={theme === 'dark'}
        onClick={() => choose('dark')}
        title="Switch to Dark Mode"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <span>Dark</span>
      </button>
    </div>
  );
}

export default ThemeModeController;