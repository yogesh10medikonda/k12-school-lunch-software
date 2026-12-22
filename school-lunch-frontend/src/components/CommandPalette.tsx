'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Dashboard Overview', href: '/dashboard', group: 'Workspace' },
  { label: 'Students & Allergies', href: '/dashboard/students', group: 'Workspace' },
  { label: 'Menu Planning', href: '/dashboard/menus', group: 'Workspace' },
  { label: 'Nutrition Guidelines', href: '/dashboard/nutrition', group: 'Workspace' },
  { label: 'Ingredient Inventory', href: '/dashboard/inventory', group: 'Workspace' },
  { label: 'Vendors & Pricing', href: '/dashboard/vendors', group: 'Workspace' },
  { label: 'Purchase Orders', href: '/dashboard/purchase-orders', group: 'Workspace' },
  { label: 'Food Waste Logs', href: '/dashboard/food-waste', group: 'Workspace' },
  { label: 'Analytics & Reports', href: '/dashboard/analytics', group: 'Workspace' },
  { label: 'Super Admin Console', href: '/super-admin', group: 'Platform' },
  { label: 'Interactive Demo', href: '/demo', group: 'Public' },
  { label: 'School Onboarding', href: '/onboarding', group: 'Public' },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-20 backdrop-blur-sm no-print"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a module... (e.g. Menus, Vendors, Demo)"
            className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-400">
              No matching pages found.
            </p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.href}
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
              >
                <div>
                  <span className="font-medium">{item.label}</span>
                  <span className="ml-2 text-xs text-slate-400">{item.group}</span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 opacity-60" />
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400">
          <span>Press Esc to close</span>
          <span>Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}