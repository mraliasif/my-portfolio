import { useRef } from 'react';
import { player } from '../audio/player.ts';
import { timeScale, useStudio } from '../state/store.ts';
import { cx, useFrame } from './controls.tsx';

const R_MIN = 11;
const R_MAX = 25;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * A cassette window that tells the truth: tape winds from the left hub to the
 * right as the track plays, and the hubs turn at the speed you have set.
 */
export function Reels({ className, idle }: { className?: string; idle?: boolean }) {
  const hubL = useRef<SVGGElement>(null);
  const hubR = useRef<SVGGElement>(null);
  const tapeL = useRef<SVGCircleElement>(null);
  const tapeR = useRef<SVGCircleElement>(null);
  const angle = useRef({ l: 0, r: 0 });

  useFrame((dt) => {
    const s = useStudio.getState();
    const frames = s.track?.frames ?? 1;
    const p = idle || !s.track ? 0.32 : player.position(frames) / frames;
    const area = (x: number) => Math.sqrt(R_MIN ** 2 + (R_MAX ** 2 - R_MIN ** 2) * x);
    const rl = area(1 - p);
    const rr = area(p);
    const v = idle ? 14 : s.playing ? 46 * timeScale(s) : 0;
    if (!still.matches) {
      angle.current.l = (angle.current.l - (v / rl) * dt * 57.3) % 360;
      angle.current.r = (angle.current.r - (v / rr) * dt * 57.3) % 360;
    }
    tapeL.current?.setAttribute('r', rl.toFixed(2));
    tapeR.current?.setAttribute('r', rr.toFixed(2));
    hubL.current?.setAttribute('transform', `translate(36 32) rotate(${angle.current.l.toFixed(1)})`);
    hubR.current?.setAttribute('transform', `translate(108 32) rotate(${angle.current.r.toFixed(1)})`);
  });

  const hub = (
    <>
      <circle r="8.5" className="fill-ink-2" />
      <circle r="5.6" className="fill-card" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="-1" y="-6.6" width="2" height="3.4" rx=".6" className="fill-ink-2" transform={`rotate(${a})`} />
      ))}
    </>
  );
  return (
    <svg viewBox="0 0 144 64" className={cx('block', className)} aria-hidden="true">
      <defs>
        <clipPath id="deck">
          <rect x="1" y="1" width="142" height="62" rx="12" />
        </clipPath>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-fg)' }} stopOpacity=".09" />
          <stop offset=".45" style={{ stopColor: 'var(--color-fg)' }} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="142" height="62" rx="12" className="fill-obsidian-2 stroke-line" />
      <g clipPath="url(#deck)">
        <circle ref={tapeL} cx="36" cy="32" r={R_MAX} className="fill-tape stroke-tape-edge" strokeWidth=".8" />
        <circle ref={tapeR} cx="108" cy="32" r={R_MIN} className="fill-tape stroke-tape-edge" strokeWidth=".8" />
        <path d="M8 60H136" className="stroke-tape-edge" strokeWidth="1.4" />
        <g ref={hubL} transform="translate(36 32)">
          {hub}
        </g>
        <g ref={hubR} transform="translate(108 32)">
          {hub}
        </g>
        <rect x="1" y="1" width="142" height="62" fill="url(#glass)" />
      </g>
    </svg>
  );
}
