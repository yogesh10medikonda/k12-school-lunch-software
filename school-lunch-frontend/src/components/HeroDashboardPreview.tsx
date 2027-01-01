'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Clock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Users,
  Utensils,
} from 'lucide-react';

type PreviewTab = 'overview' | 'students' | 'inventory' | 'menus' | 'orders' | 'waste';

const TABS: { id: PreviewTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'students', label: 'Students' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'menus', label: 'Menus' },
  { id: 'orders', label: 'Orders' },
  { id: 'waste', label: 'Waste' },
];

export default function HeroDashboardPreview() {
  const [activeTab, setActiveTab] = React.useState<PreviewTab>('overview');

  return (
    <div className="nk-hero-demo-root w-full select-none bg-[#0a0a0b] text-left text-stone-100">
      {/* Compact OS Brand Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-2 sm:px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#5ce6a5] text-xs font-extrabold text-[#050806]">
            N
          </div>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-xs font-semibold tracking-tight text-stone-100">
              NutriKitchen <span className="font-normal text-stone-400">OS</span>
            </div>
            <div className="truncate text-[9.5px] text-stone-400">
              Greenfield Public School · Sample sandbox
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-[9.5px] font-medium text-stone-200 transition hover:border-[#5ce6a5]/40 hover:text-[#5ce6a5]"
        >
          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
          Reset Demo
        </button>
      </div>

      {/* Tab Strip */}
      <div
        role="tablist"
        aria-label="Workspace preview tabs"
        className="flex gap-0.5 overflow-x-auto border-b border-white/[0.07] px-2.5 sm:px-3"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 border-b-2 px-2 py-1.5 text-[10px] font-medium transition ${
                isActive
                  ? 'border-[#5ce6a5] text-[#5ce6a5]'
                  : 'border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Body (compact height) */}
      <div className="space-y-2 p-3 sm:p-3.5">
        {activeTab === 'overview' && (
          <>
            {/* Expiry Alert Bar */}
            <div className="flex items-center gap-2 rounded-md border border-amber-400/30 bg-amber-400/[0.08] px-2.5 py-1.5">
              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
              <p className="truncate text-[10px] font-medium text-amber-200">
                Expiry Warning: Eggs &amp; Milk expiring in 48h
              </p>
            </div>

            {/* 4 Compact KPI Tiles */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <div className="rounded-md border border-white/[0.08] bg-[#121214] p-2">
                <Users className="h-3 w-3 text-[#5ce6a5]" aria-hidden="true" />
                <div className="mt-1 text-[15px] font-bold leading-none tabular-nums text-stone-100">
                  840
                </div>
                <div className="mt-0.5 truncate text-[9px] text-stone-400">
                  Students (14 Allergies)
                </div>
              </div>

              <div className="rounded-md border border-white/[0.08] bg-[#121214] p-2">
                <Box className="h-3 w-3 text-[#5ce6a5]" aria-hidden="true" />
                <div className="mt-1 text-[15px] font-bold leading-none tabular-nums text-stone-100">
                  94%
                </div>
                <div className="mt-0.5 truncate text-[9px] text-stone-400">
                  Stock Readiness
                </div>
              </div>

              <div className="rounded-md border border-white/[0.08] bg-[#121214] p-2">
                <Utensils className="h-3 w-3 text-[#5ce6a5]" aria-hidden="true" />
                <div className="mt-1 text-[15px] font-bold leading-none tabular-nums text-stone-100">
                  1,340
                </div>
                <div className="mt-0.5 truncate text-[9px] text-stone-400">
                  Planned Servings
                </div>
              </div>

              <div className="rounded-md border border-white/[0.08] bg-[#121214] p-2">
                <div className="flex items-center justify-between gap-1">
                  <Trash2 className="h-3 w-3 shrink-0 text-stone-300" aria-hidden="true" />
                  <span className="truncate text-[8px] font-medium text-[#5ce6a5]">
                    Under 5%
                  </span>
                </div>
                <div className="mt-1 text-[15px] font-bold leading-none tabular-nums text-stone-100">
                  3.8%
                </div>
                <div className="mt-0.5 truncate text-[9px] text-stone-400">
                  Food Waste Rate
                </div>
              </div>
            </div>

            {/* Bottom Split: Today's Menu + Waste Sparkline */}
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className="rounded-md border border-white/[0.08] bg-[#121214] p-2.5">
                <div className="text-[10px] font-semibold text-stone-200">
                  Today&apos;s Menu
                </div>
                <p className="mt-0.5 text-[9.5px] leading-snug text-stone-400">
                  Ragi Idli &amp; Sambar (Breakfast), Egg Fried Rice (Lunch)
                </p>
                <div className="mt-2 flex items-center gap-1 text-[9.5px] font-semibold text-stone-200">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[#5ce6a5]" aria-hidden="true" />
                  Allergy Safeguards
                </div>
                <p className="mt-0.5 text-[9.5px] text-stone-400">
                  14 students flagged, peanut-free prep counter
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-md border border-white/[0.08] bg-[#121214] p-2.5">
                <div>
                  <div className="text-[10px] font-semibold text-stone-200">
                    Inventory Expiry
                  </div>
                  <p className="mt-0.5 truncate text-[9.5px] text-stone-400">
                    Eggs, Milk (24h) · Toor Dal (Low stock)
                  </p>
                </div>

                <div className="mt-1.5">
                  <div className="mb-0.5 flex items-center justify-between text-[9.5px]">
                    <span className="font-semibold text-stone-200">Weekly Waste Trend</span>
                    <span className="tabular-nums text-[#5ce6a5]">-1.4%</span>
                  </div>
                  <svg
                    viewBox="0 0 220 42"
                    className="h-[38px] w-full"
                    role="img"
                    aria-label="Weekly waste rate trending down"
                  >
                    <defs>
                      <linearGradient id="nkHeroWasteFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#5ce6a5" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#5ce6a5" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line x1="0" y1="39" x2="220" y2="39" stroke="rgba(255,255,255,0.08)" />
                    <path
                      d="M 2 30 C 30 22, 54 27, 84 20 C 114 13, 138 22, 166 15 C 188 10, 204 8, 218 6 L 218 39 L 2 39 Z"
                      fill="url(#nkHeroWasteFill)"
                    />
                    <path
                      d="M 2 30 C 30 22, 54 27, 84 20 C 114 13, 138 22, 166 15 C 188 10, 204 8, 218 6"
                      fill="none"
                      stroke="#5ce6a5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'students' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-stone-200">Allergy Safeguards</span>
              <span className="text-rose-300">14 flagged of 840</span>
            </div>
            {[
              { name: 'Aarav Sharma', meta: 'Grade 4 · Peanut-free tray', tag: 'Peanut' },
              { name: 'Ananya Reddy', meta: 'Grade 6 · Dairy-free dal alt', tag: 'Dairy' },
              { name: 'Kabir Verma', meta: 'Grade 3 · Rice pongal swap', tag: 'Gluten' },
            ].map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#121214] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-stone-100">{s.name}</p>
                  <p className="truncate text-[9.5px] text-stone-400">{s.meta}</p>
                </div>
                <span className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-rose-300 ring-1 ring-rose-500/30">
                  {s.tag}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-stone-200">Batch Expiry Watch</span>
              <span className="text-[#5ce6a5]">94% stock healthy</span>
            </div>
            {[
              { name: 'Eggs (Fresh)', qty: '120 pcs', exp: 'Expires today', cls: 'bg-rose-500/15 text-rose-300 ring-rose-500/30' },
              { name: 'Milk (Toned)', qty: '18 L', exp: 'Tomorrow', cls: 'bg-amber-400/15 text-amber-300 ring-amber-400/30' },
              { name: 'Toor Dal', qty: '4 kg (low)', exp: 'Reorder', cls: 'bg-amber-400/15 text-amber-300 ring-amber-400/30' },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#121214] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-stone-100">{item.name}</p>
                  <p className="text-[9.5px] tabular-nums text-stone-400">{item.qty}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ring-1 ${item.cls}`}>
                  {item.exp}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'menus' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-stone-200">Weekly Meal Plan</span>
              <span className="text-[#5ce6a5]">Mon – Fri active</span>
            </div>
            {[
              { day: 'Wednesday', meal: 'Dal Tadka, Rice & Veg Salad', note: 'Uses tomatoes' },
              { day: 'Thursday', meal: 'Ragi Idli & Egg Fried Rice', note: 'Gluten-free swap' },
              { day: 'Friday', meal: 'Chole, Jeera Rice & Banana', note: 'All clear' },
            ].map((m) => (
              <div
                key={m.day}
                className="flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#121214] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-100">
                    <Utensils className="h-2.5 w-2.5 shrink-0 text-[#5ce6a5]" aria-hidden="true" />
                    {m.day}
                  </p>
                  <p className="truncate text-[9.5px] text-stone-400">{m.meal}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[9.5px] text-stone-300">
                  <Clock className="h-2.5 w-2.5 text-amber-400" aria-hidden="true" />
                  {m.note}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-stone-200">Supplier Purchase Orders</span>
              <span className="text-[#5ce6a5]">2 arriving today</span>
            </div>
            {[
              { id: 'PO-2041', vendor: 'FreshFarm Dairy · 40 L milk', status: 'In transit' },
              { id: 'PO-2042', vendor: 'Kisan Grains · 25 kg toor dal', status: 'Approved' },
              { id: 'PO-2039', vendor: 'GreenLeaf Produce · tomatoes', status: 'Delivered' },
            ].map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between gap-2 rounded-md border border-white/[0.08] bg-[#121214] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold tabular-nums text-stone-100">
                    {o.id}
                  </p>
                  <p className="truncate text-[9.5px] text-stone-400">{o.vendor}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#5ce6a5]/10 px-2 py-0.5 text-[9.5px] font-semibold text-[#5ce6a5] ring-1 ring-[#5ce6a5]/25">
                  <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'waste' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-md border border-[#5ce6a5]/25 bg-[#5ce6a5]/[0.07] px-2.5 py-1.5 text-[10px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#d8ffec]">
                <CheckCircle2 className="h-3 w-3 text-[#5ce6a5]" aria-hidden="true" />
                3.8% Waste Rate (under 5% target)
              </span>
              <span className="tabular-nums text-[#5ce6a5]">-1.4% mo</span>
            </div>
            <div className="space-y-1.5 rounded-md border border-white/[0.08] bg-[#121214] p-2.5">
              {[
                { label: 'Over-production', pct: 48 },
                { label: 'Plate waste', pct: 32 },
                { label: 'Leftover trays', pct: 20 },
              ].map((row) => (
                <div key={row.label} className="space-y-0.5">
                  <div className="flex justify-between text-[9.5px] text-stone-300">
                    <span>{row.label}</span>
                    <span className="tabular-nums text-stone-400">{row.pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-[#5ce6a5]"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}