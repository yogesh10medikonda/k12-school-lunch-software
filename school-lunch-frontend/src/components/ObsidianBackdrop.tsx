import type { CSSProperties } from 'react';

// 36 deterministic mint stars/embers — pure Server Component, zero hydration mismatch
const STARS = [
  { left: '3%', bottom: '4%', size: 2, duration: '7.4s', delay: '-0.6s', opacity: 0.55, drift: 12 },
  { left: '7%', bottom: '22%', size: 3, duration: '8.8s', delay: '-3.4s', opacity: 0.48, drift: -10 },
  { left: '11%', bottom: '10%', size: 2, duration: '7.8s', delay: '-5.1s', opacity: 0.6, drift: 16 },
  { left: '14%', bottom: '36%', size: 2, duration: '6.9s', delay: '-1.8s', opacity: 0.42, drift: -8 },
  { left: '18%', bottom: '8%', size: 3, duration: '9.2s', delay: '-4.5s', opacity: 0.52, drift: 14 },
  { left: '21%', bottom: '48%', size: 2, duration: '7.2s', delay: '-2.2s', opacity: 0.45, drift: -14 },
  { left: '25%', bottom: '14%', size: 2, duration: '8.1s', delay: '-6.0s', opacity: 0.55, drift: 10 },
  { left: '28%', bottom: '30%', size: 3, duration: '8.9s', delay: '-1.1s', opacity: 0.4, drift: 16 },
  { left: '32%', bottom: '5%', size: 2, duration: '6.8s', delay: '-3.8s', opacity: 0.52, drift: -12 },
  { left: '35%', bottom: '24%', size: 2, duration: '7.6s', delay: '-0.3s', opacity: 0.46, drift: 14 },
  { left: '38%', bottom: '12%', size: 2, duration: '9.4s', delay: '-5.6s', opacity: 0.42, drift: -14 },
  { left: '41%', bottom: '42%', size: 3, duration: '6.6s', delay: '-2.7s', opacity: 0.54, drift: 8 },
  { left: '45%', bottom: '9%', size: 2, duration: '8.2s', delay: '-4.9s', opacity: 0.5, drift: -10 },
  { left: '48%', bottom: '28%', size: 2, duration: '8.4s', delay: '-1.5s', opacity: 0.44, drift: 18 },
  { left: '51%', bottom: '6%', size: 3, duration: '7.3s', delay: '-3.2s', opacity: 0.56, drift: -16 },
  { left: '54%', bottom: '38%', size: 2, duration: '6.5s', delay: '-5.8s', opacity: 0.42, drift: 12 },
  { left: '57%', bottom: '16%', size: 2, duration: '8.9s', delay: '-0.9s', opacity: 0.5, drift: -8 },
  { left: '60%', bottom: '32%', size: 2, duration: '7.7s', delay: '-4.1s', opacity: 0.46, drift: 15 },
  { left: '63%', bottom: '7%', size: 3, duration: '9.3s', delay: '-2.0s', opacity: 0.54, drift: -14 },
  { left: '66%', bottom: '21%', size: 2, duration: '6.9s', delay: '-6.2s', opacity: 0.48, drift: 11 },
  { left: '69%', bottom: '11%', size: 2, duration: '8.3s', delay: '-1.3s', opacity: 0.55, drift: -12 },
  { left: '72%', bottom: '44%', size: 3, duration: '7.5s', delay: '-3.9s', opacity: 0.42, drift: 16 },
  { left: '75%', bottom: '15%', size: 2, duration: '6.4s', delay: '-5.3s', opacity: 0.52, drift: -10 },
  { left: '78%', bottom: '26%', size: 2, duration: '8.6s', delay: '-2.5s', opacity: 0.46, drift: 14 },
  { left: '81%', bottom: '5%', size: 3, duration: '7.9s', delay: '-0.7s', opacity: 0.58, drift: -16 },
  { left: '84%', bottom: '34%', size: 2, duration: '9.1s', delay: '-4.7s', opacity: 0.44, drift: 12 },
  { left: '87%', bottom: '12%', size: 2, duration: '6.8s', delay: '-1.6s', opacity: 0.5, drift: -9 },
  { left: '90%', bottom: '40%', size: 2, duration: '7.8s', delay: '-5.4s', opacity: 0.42, drift: 13 },
  { left: '93%', bottom: '8%', size: 3, duration: '8.2s', delay: '-3.0s', opacity: 0.55, drift: -14 },
  { left: '96%', bottom: '20%', size: 2, duration: '7.1s', delay: '-2.1s', opacity: 0.45, drift: 10 },
  { left: '9%', bottom: '56%', size: 2, duration: '8.7s', delay: '-4.3s', opacity: 0.36, drift: 14 },
  { left: '23%', bottom: '62%', size: 2, duration: '7.4s', delay: '-0.4s', opacity: 0.38, drift: -12 },
  { left: '43%', bottom: '58%', size: 2, duration: '9.5s', delay: '-2.9s', opacity: 0.4, drift: 10 },
  { left: '61%', bottom: '54%', size: 2, duration: '6.7s', delay: '-5.0s', opacity: 0.38, drift: -14 },
  { left: '77%', bottom: '64%', size: 2, duration: '8.5s', delay: '-1.9s', opacity: 0.35, drift: 12 },
  { left: '89%', bottom: '59%', size: 2, duration: '7.6s', delay: '-4.8s', opacity: 0.38, drift: -10 },
] as const;

export default function ObsidianBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="nk-obs-fixed pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="nk-obs-extra-lines" aria-hidden="true">
        <div className="nk-obs-extra-hline-track">
          <div className="nk-obs-extra-hline-beam" />
        </div>
        <div className="nk-obs-vline-track nk-obs-vline-left">
          <div className="nk-obs-vline-beam nk-obs-vline-beam-tb" />
        </div>
        <div className="nk-obs-vline-track nk-obs-vline-right">
          <div className="nk-obs-vline-beam nk-obs-vline-beam-bt" />
        </div>
      </div>
      {/* Whisper-soft orbs */}
      <div className="nk-obs-orb nk-obs-orb-a" />
      <div className="nk-obs-orb nk-obs-orb-b" />

      {/* Subtle hairline grid, matte film grain, and edge vignette */}
      <div className="nk-obs-grid absolute inset-0" />
      <div className="nk-obs-grain absolute inset-0" />
      <div className="nk-obs-vignette absolute inset-0" />

      {/* Rising mint stars/embers */}
      {STARS.map((star, idx) => (
        <span
          key={idx}
          className="nk-obs-star"
          style={
            {
              left: star.left,
              bottom: star.bottom,
              width: `${star.size}px`,
              height: `${star.size}px`,
              animationDuration: star.duration,
              animationDelay: star.delay,
              '--nk-star-alpha': star.opacity,
              '--nk-star-drift': `${star.drift}px`,
            } as CSSProperties
          }
        />
      ))}

      {/* Exactly 2 crisp animated horizontal lines across the entire viewport */}
      <div className="nk-obs-hline-track" style={{ top: '28%' }}>
        <span className="nk-obs-hline-beam" />
      </div>
      <div className="nk-obs-hline-track" style={{ top: '72%' }}>
        <span className="nk-obs-hline-beam nk-obs-hline-beam--reverse" />
      </div>
    </div>
  );
}