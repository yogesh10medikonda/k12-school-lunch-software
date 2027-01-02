'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export type NkTheme = 'dark' | 'light';

const STORAGE_KEY = 'nk-theme';

const PUBLIC_PREFIXES = [
  '/about',
  '/blog',
  '/careers',
  '/clients',
  '/contact',
  '/faqs',
  '/privacy-terms',
  '/services',
  '/testimonials',
  '/demo',
];

const AUTH_PREFIXES = [
  '/super-admin/login',
  '/login',
  '/signin',
  '/sign-in',
  '/register',
  '/onboarding',
  '/forgot',
  '/reset',
  '/auth',
];

function classifyPage(pathname: string): 'landing' | 'public' | 'auth' | 'dashboard' {
  const lp = (pathname || '/').toLowerCase();
  if (lp === '/' || lp === '') return 'landing';
  for (let i = 0; i < AUTH_PREFIXES.length; i++) {
    if (lp.indexOf(AUTH_PREFIXES[i]) === 0) return 'auth';
  }
  for (let i = 0; i < PUBLIC_PREFIXES.length; i++) {
    const p = PUBLIC_PREFIXES[i];
    if (lp === p || lp.indexOf(p + '/') === 0) return 'public';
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
  const active: NkTheme = page === 'dashboard' ? theme : 'dark';

  root.setAttribute('data-theme', active);
  root.setAttribute('data-nk-theme', active);
  root.setAttribute('data-nk-page', page);
  root.classList.toggle('dark', active === 'dark');
  root.classList.toggle('light', active === 'light');
  root.classList.toggle('nk-dark', active === 'dark');
  root.classList.toggle('nk-light', active === 'light');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', active === 'dark' ? '#070707' : '#f4f6f8');
  }
}

export function ThemeModeController() {
  const pathname = usePathname() || '/';
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<NkTheme>('dark');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const page = classifyPage(pathname);
    if (page === 'dashboard') {
      const saved = readStoredTheme();
      setTheme(saved);
      applyTheme(pathname, saved);
    } else {
      setTheme('dark');
      applyTheme(pathname, 'dark');
    }
  }, [mounted, pathname]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        const curPath = window.location.pathname || '/';
        if (classifyPage(curPath) === 'dashboard') {
          setTheme(e.newValue);
          applyTheme(curPath, e.newValue);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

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

  if (!mounted || classifyPage(pathname) !== 'dashboard') return null;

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