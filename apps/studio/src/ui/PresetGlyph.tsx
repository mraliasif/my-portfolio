import { activeAmbient, LOFI_ZERO, type Settings } from '../state/settings.ts';
import { Rng } from '../dsp/math.ts';

const W = 132;
const H = 56;

/**
 * A picture of the settings themselves: bars spread out as the speed drops,
 * trail off with the reverb, roughen with lo-fi, dim with the low-pass, and
 * gain slanted strokes for each ambient sound.
 */
export function PresetGlyph({ settings: s, className }: { settings: Settings; className?: string }) {
  const rng = new Rng(Math.round(s.speed * 1000 + s.reverb.mix * 77 + s.lofi.warmth * 13 + s.lofi.crackle * 7));
  const wet = s.reverb.on ? (s.reverb.mix / 60) * (s.reverb.intensity / 100) : 0;
  const decay = s.reverb.on ? s.reverb.decay : 0;
  const lofi = s.lofi.on
    ? Object.keys(LOFI_ZERO).reduce((a, k) => a + s.lofi[k as keyof typeof LOFI_ZERO], 0) / 420
    : 0;
  const dark = Math.min(1, (s.lofi.on ? s.lofi.muffle / 70 : 0) + (s.eq.lowpass < 9000 ? 0.5 : 0));
  const beds = activeAmbient(s).length;
  const gap = 4.4 + (1 - s.speed) * 13;
  const solid = Math.round((W * 0.56) / gap);
  const bars = [];
  for (let i = 0; ; i++) {
    const x = 5 + i * gap;
    if (x > W - 4) break;
    const k = Math.max(0, i - solid) * gap;
    const body = 0.34 + 0.66 * Math.abs(Math.sin(i * 0.83 + s.speed * 9) * Math.cos(i * 0.31));
    const trail = k ? wet * Math.exp(-k / (5 + decay * 6)) : 1;
    const h = body * trail * (H - 12) * (1 - lofi * 0.35 * rng.next());
    if (h < 1.5) break;
    bars.push(
      <rect
        key={i}
        x={x}
        y={(H - h) / 2 + (lofi ? rng.bi() * lofi * 2.5 : 0)}
        width={2.6}
        height={h}
        rx={1.3}
        className={k ? 'fill-accent' : dark > 0.4 ? 'fill-sage' : 'fill-accent-bright'}
        opacity={k ? 0.25 + 0.55 * trail : 1 - dark * 0.3}
      />,
    );
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden="true">
      {Array.from({ length: Math.min(3, beds) * 9 }, (_, i) => {
        const x = rng.next() * W;
        const y = rng.next() * (H - 9);
        return <line key={i} x1={x} y1={y} x2={x - 2.6} y2={y + 8} className="stroke-sage" strokeOpacity=".5" strokeLinecap="round" />;
      })}
      {Array.from({ length: s.lofi.on ? Math.round((s.lofi.crackle + s.lofi.hiss) / 6) : 0 }, (_, i) => (
        <circle key={i} cx={rng.next() * W} cy={rng.next() * H} r={0.5 + rng.next() * 0.6} className="fill-ink-2" opacity=".5" />
      ))}
      {bars}
    </svg>
  );
}

export function Outline({ data, className }: { data: number[]; className?: string }) {
  return (
    <svg viewBox={`0 0 ${data.length * 3} 40`} preserveAspectRatio="none" className={className} aria-hidden="true">
      {data.map((v, i) => {
        const h = Math.max(1.5, v * 38);
        return <rect key={i} x={i * 3} y={20 - h / 2} width="2" height={h} rx="1" fill="currentColor" />;
      })}
    </svg>
  );
}
