'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { usePathname } from 'next/navigation';

type SideStar = {
  id: string;
  left?: string;
  right?: string;
  top: string;
  size: number;
  fill: string;
  glow: string;
  dur: string;
  delay: string;
};

const SIDE_STARS: SideStar[] = [
  // Left margin — right before "NutriKitchen"
  { id: 'l1', left: '4.2%', top: '29%', size: 26, fill: '#a7f3d0', glow: '#5ce6a5', dur: '3.1s', delay: '0s' },
  { id: 'l2', left: '8.6%', top: '42%', size: 34, fill: '#ffffff', glow: '#5ce6a5', dur: '2.6s', delay: '0.8s' },
  { id: 'l3', left: '5.0%', top: '58%', size: 22, fill: '#d1fae5', glow: '#34d399', dur: '3.5s', delay: '1.5s' },

  // Right margin — right after the nutrikitchen.cv/demo preview card
  { id: 'r1', right: '7.6%', top: '27%', size: 32, fill: '#ffffff', glow: '#5ce6a5', dur: '2.8s', delay: '0.4s' },
  { id: 'r2', right: '3.4%', top: '44%', size: 24, fill: '#a7f3d0', glow: '#5ce6a5', dur: '3.3s', delay: '1.2s' },
  { id: 'r3', right: '8.2%', top: '62%', size: 26, fill: '#e0f2fe', glow: '#5ce6a5', dur: '3.7s', delay: '1.9s' },
];

const STAR_STYLES = `
.nk-hero-side-stars {
  position: fixed;
  inset: 0;
  z-index: 25;
  pointer-events: none;
  overflow: hidden;
  transition: opacity 140ms linear;
}
.nk-side-star {
  position: absolute;
  transform: translate(-50%, -50%);
  transform-origin: center;
  will-change: transform, opacity;
  animation: nk-side-star-pulse var(--s-dur, 3s) ease-in-out var(--s-delay, 0s) infinite;
}
.nk-side-star-halo {
  position: absolute;
  inset: -45%;
  border-radius: 9999px;
  background: radial-gradient(circle, var(--s-glow, #5ce6a5) 0%, transparent 68%);
  opacity: 0.34;
}
.nk-side-star svg {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  filter:
    drop-shadow(0 0 6px #ffffff)
    drop-shadow(0 0 12px var(--s-glow, #5ce6a5));
}
@keyframes nk-side-star-pulse {
  0%, 100% { opacity: 0.68; transform: translate(-50%, -50%) scale(0.84) rotate(0deg); }
  50%      { opacity: 1;    transform: translate(-50%, -50%) scale(1.14) rotate(8deg); }
}
@media (max-width: 1120px) {
  .nk-hero-side-stars { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .nk-side-star { animation: none !important; opacity: 0.9 !important; }
}
`;

export function HeroSideStars() {
  const pathname = usePathname() || '/';
  const isLanding = pathname === '/' || pathname === '';
  const [mounted, setMounted] = useState(false);
  const [fade, setFade] = useState(1);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !isLanding) return;
    const onScroll = () => {
      const y = window.scrollY || 0;
      const next = Math.max(0, Math.min(1, 1 - (y - 180) / 260));
      setFade(next);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [mounted, isLanding]);

  if (!mounted || !isLanding) return null;

  return (
    <>
      <style>{STAR_STYLES}</style>
      <div
        aria-hidden="true"
        className="nk-hero-side-stars"
        style={{ opacity: fade }}
      >
        {SIDE_STARS.map((s) => {
          const styleObj: CSSProperties = {
            left: s.left,
            right: s.right,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            ...({
              '--s-glow': s.glow,
              '--s-dur': s.dur,
              '--s-delay': s.delay,
            } as CSSProperties),
          };
          return (
            <div key={s.id} className="nk-side-star" style={styleObj}>
              <span className="nk-side-star-halo" />
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 0.8L14.3 9.7L23.2 12L14.3 14.3L12 23.2L9.7 14.3L0.8 12L9.7 9.7L12 0.8Z"
                  fill={s.fill}
                />
                <circle cx="12" cy="12" r="2.2" fill="#ffffff" />
              </svg>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default HeroSideStars;