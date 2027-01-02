'use client';

import { useEffect, type CSSProperties } from 'react';

const cssVars = (vars: Record<string, string | number>): CSSProperties =>
  vars as CSSProperties;

const PALETTE = [
  '#ffffff',
  '#f4f4f5',
  '#d1fae5',
  '#5ce6a5',
  '#a7f3d0',
  '#bae6fd',
  '#e0f2fe',
] as const;

function makeStars(count: number) {
  let seed = 42197;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed;
  };
  return Array.from({ length: count }, (_, i) => {
    const left = (next() % 10000) / 100;
    const top = (next() % 10000) / 100;
    const tierRoll = next() % 100;
    const sizeRoll = next() % 100;
    const color = PALETTE[next() % PALETTE.length];
    const layer = i % 6;
    const tier = tierRoll < 10 ? 'hero' : tierRoll < 35 ? 'mid' : 'dust';
    const size =
      tier === 'hero'
        ? 3.4 + (sizeRoll % 14) / 10
        : tier === 'mid'
          ? 2.3 + (sizeRoll % 10) / 10
          : 1.3 + (sizeRoll % 9) / 10;
    const opacity =
      tier === 'hero'
        ? 0.98
        : tier === 'mid'
          ? 0.78 + (sizeRoll % 20) / 100
          : 0.45 + (sizeRoll % 40) / 100;
    return {
      id: `st-${i}`,
      left: `${left.toFixed(2)}%`,
      top: `${top.toFixed(2)}%`,
      size: `${size.toFixed(1)}px`,
      color,
      opacity: opacity.toFixed(2),
      tier,
      layer,
    };
  });
}

const STARS = makeStars(150);

const SPARKLES = [
  { id: 'sp01', left: '9%', top: '12%', size: '22px', dur: '2.9s', delay: '0s', color: '#86efac' },
  { id: 'sp02', left: '24%', top: '19%', size: '16px', dur: '3.6s', delay: '0.8s', color: '#ffffff' },
  { id: 'sp03', left: '43%', top: '8%', size: '20px', dur: '3.2s', delay: '1.5s', color: '#bae6fd' },
  { id: 'sp04', left: '66%', top: '14%', size: '24px', dur: '3.8s', delay: '0.3s', color: '#5ce6a5' },
  { id: 'sp05', left: '84%', top: '10%', size: '18px', dur: '2.7s', delay: '1.1s', color: '#ffffff' },
  { id: 'sp06', left: '92%', top: '34%', size: '22px', dur: '3.4s', delay: '1.7s', color: '#86efac' },
  { id: 'sp07', left: '7%', top: '48%', size: '20px', dur: '4.0s', delay: '0.5s', color: '#e0f2fe' },
  { id: 'sp08', left: '76%', top: '52%', size: '17px', dur: '3.1s', delay: '2.0s', color: '#ffffff' },
  { id: 'sp09', left: '16%', top: '72%', size: '21px', dur: '3.5s', delay: '1.3s', color: '#5ce6a5' },
  { id: 'sp10', left: '54%', top: '79%', size: '16px', dur: '2.8s', delay: '0.6s', color: '#ffffff' },
  { id: 'sp11', left: '87%', top: '82%', size: '24px', dur: '3.9s', delay: '1.9s', color: '#a7f3d0' },
  { id: 'sp12', left: '34%', top: '90%', size: '18px', dur: '3.3s', delay: '2.4s', color: '#bae6fd' },
] as const;

const METEORS = [
  { id: 'm1', top: '10%', left: '88%', len: '220px', dur: '9.5s', delay: '1.0s' },
  { id: 'm2', top: '34%', left: '94%', len: '190px', dur: '13.0s', delay: '4.8s' },
  { id: 'm3', top: '4%', left: '62%', len: '240px', dur: '11.5s', delay: '8.2s' },
] as const;

const GRID_DOTS = [
  { left: '20%', top: '20%' },
  { left: '45%', top: '32%' },
  { left: '70%', top: '20%' },
  { left: '32%', top: '58%' },
  { left: '82%', top: '46%' },
  { left: '58%', top: '72%' },
] as const;

const VERTICAL_BEAMS = [
  { id: 'vb1', left: '14%', h: '175px', dur: '5.2s', delay: '0.4s', op: 0.72 },
  { id: 'vb2', left: '32%', h: '210px', dur: '4.8s', delay: '1.7s', op: 0.82 },
  { id: 'vb3', left: '50%', h: '235px', dur: '6.1s', delay: '0.9s', op: 0.9 },
  { id: 'vb4', left: '70%', h: '180px', dur: '5.5s', delay: '0.1s', op: 0.76 },
  { id: 'vb5', left: '86%', h: '205px', dur: '6.7s', delay: '2.3s', op: 0.72 },
] as const;

export function ObsidianBackdrop({
  variant = 'hero',
}: {
  variant?: 'hero' | 'ambient';
}) {
  const isAmbient = variant === 'ambient';

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    const observeNew = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>('.nk-reveal:not(.is-visible)').forEach((el) => io.observe(el));
    };
    observeNew(document);

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches('.nk-reveal:not(.is-visible)')) io.observe(node);
          observeNew(node);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    let rafId = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const target = e.target as HTMLElement | null;
        const card = target?.closest<HTMLElement>('.nk-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      document.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={isAmbient ? 'nk-obsidian-bg nk-obsidian-bg--ambient' : 'nk-obsidian-bg'}
    >
      {!isAmbient ? (
        <>
          <div className="nk-aurora nk-aurora--top" />
          <div className="nk-aurora nk-aurora--right" />
          <div className="nk-aurora nk-aurora--bottom" />
          <div className="nk-grid" />
          {GRID_DOTS.map((dot) => (
            <div
              key={`${dot.left}-${dot.top}`}
              className="nk-grid-dot"
              style={{ left: dot.left, top: dot.top }}
            />
          ))}
        </>
      ) : null}

      {[0, 1, 2, 3, 4, 5].map((layer) => (
        <div key={layer} className={`nk-star-layer nk-star-layer--${layer}`}>
          {STARS.filter((s) => s.layer === layer).map((s) => (
            <span
              key={s.id}
              className={`nk-star nk-star--${s.tier}`}
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                ...cssVars({
                  '--star-color': s.color,
                  '--star-op': s.opacity,
                }),
              }}
            />
          ))}
        </div>
      ))}

      {SPARKLES.map((sp) => (
        <div
          key={sp.id}
          className="nk-sparkle"
          style={{
            left: sp.left,
            top: sp.top,
            ...cssVars({
              '--sp-size': sp.size,
              '--sp-dur': sp.dur,
              '--sp-delay': sp.delay,
              '--sp-color': sp.color,
            }),
          }}
        >
          <span className="nk-sparkle-core" />
        </div>
      ))}

      {METEORS.map((m) => (
        <div
          key={m.id}
          className="nk-meteor"
          style={cssVars({
            '--m-top': m.top,
            '--m-left': m.left,
            '--m-len': m.len,
            '--m-dur': m.dur,
            '--m-delay': m.delay,
          })}
        />
      ))}

      <div className="nk-h-rail" style={{ top: '19%' }}>
        <div
          className="nk-h-beam nk-h-beam--ltr"
          style={cssVars({ '--h-dur': isAmbient ? '6.4s' : '5.2s', '--h-delay': '0s' })}
        />
      </div>
      <div className="nk-h-rail" style={{ top: '54%' }}>
        <div
          className="nk-h-beam nk-h-beam--rtl"
          style={cssVars({ '--h-dur': isAmbient ? '7.6s' : '6.4s', '--h-delay': '1.2s' })}
        />
      </div>
      {!isAmbient ? (
        <div className="nk-h-rail" style={{ top: '83%' }}>
          <div
            className="nk-h-beam nk-h-beam--ltr"
            style={cssVars({ '--h-dur': '6.8s', '--h-delay': '2.4s' })}
          />
        </div>
      ) : null}

      {!isAmbient
        ? VERTICAL_BEAMS.map((vb) => (
            <div
              key={vb.id}
              className="nk-v-beam"
              style={{
                left: vb.left,
                ...cssVars({
                  '--v-h': vb.h,
                  '--v-dur': vb.dur,
                  '--v-delay': vb.delay,
                  '--v-op': vb.op,
                }),
              }}
            />
          ))
        : null}
    </div>
  );
}

export default ObsidianBackdrop;