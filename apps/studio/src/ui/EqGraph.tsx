import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { BASS_FREQ, EQ_BANDS, HP_OFF, LP_OFF, TREBLE_FREQ } from '../dsp/params.ts';
import { svfCoefs, svfMagnitudeDb } from '../dsp/svf.ts';
import { SAMPLE_RATE } from '../audio/player.ts';
import type { Settings } from '../state/settings.ts';
import { patch } from '../state/store.ts';
import { readBands } from './Analyser.tsx';
import { cx, useCanvas, useFrame } from './controls.tsx';
import { fade, palette } from './theme.ts';
import { hz, signed } from './format.ts';

const W = 720;
const H = 220;
const LO = 20;
const HI = 20000;
const RANGE = 15;
const xOf = (f: number) => (Math.log(f / LO) / Math.log(HI / LO)) * W;
const fOf = (x: number) => LO * Math.pow(HI / LO, x / W);
const yOf = (d: number) => H / 2 - (d / RANGE) * (H / 2 - 8);
const dOf = (y: number) => ((H / 2 - y) / (H / 2 - 8)) * RANGE;
const half = (v: number) => Math.round(Math.max(-12, Math.min(12, v)) * 2) / 2;

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  horizontal?: boolean;
  text: string;
  move: (x: number, y: number) => void;
  nudge: (d: number) => void;
  reset: () => void;
}

/** The curve is computed from the same filter coefficients the engine uses. */
export function EqGraph({ eq }: { eq: Settings['eq'] }) {
  const svg = useRef<SVGSVGElement>(null);
  const { ref: canvas, size } = useCanvas();
  const [drag, setDrag] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const bands = useRef(new Float32Array(128));

  const path = useMemo(() => {
    const sr = SAMPLE_RATE;
    const c = [
      svfCoefs('lowshelf', BASS_FREQ, 0.75, eq.bass, sr),
      svfCoefs('highshelf', TREBLE_FREQ, 0.7, eq.treble, sr),
      ...EQ_BANDS.map((b, i) => svfCoefs('bell', b.freq, b.q, eq.bands[i], sr)),
      ...(eq.highpass > HP_OFF ? [svfCoefs('highpass', eq.highpass, Math.SQRT1_2, 0, sr)] : []),
      ...(eq.lowpass < LP_OFF ? [svfCoefs('lowpass', eq.lowpass, Math.SQRT1_2, 0, sr)] : []),
    ];
    let d = '';
    for (let x = 0; x <= W; x += 4) {
      const sum = c.reduce((a, k) => a + svfMagnitudeDb(k, fOf(x), sr), 0);
      d += `${x ? 'L' : 'M'}${x} ${yOf(Math.max(-RANGE - 4, Math.min(RANGE + 1, sum))).toFixed(1)}`;
    }
    return d;
  }, [eq]);

  useFrame(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return;
    const { w, h } = size.current;
    g.clearRect(0, 0, w, h);
    if (!readBands(96, bands.current)) return;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, fade(palette().sage, 0.34));
    grad.addColorStop(1, fade(palette().sage, 0.03));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, h);
    const a = xOf(28) / W;
    const b = xOf(18000) / W;
    for (let i = 0; i < 96; i++) g.lineTo((a + ((b - a) * (i + 0.5)) / 96) * w, h - bands.current[i] * h * 0.92);
    g.lineTo(w, h);
    g.fill();
  });

  const setBand = (i: number, v: number) =>
    patch('eq', { bands: eq.bands.map((x, j) => (j === i ? half(v) : x)) as Settings['eq']['bands'] });

  const nodes: Node[] = [
    {
      id: 'hp',
      label: 'High-pass',
      horizontal: true,
      x: Math.max(9, xOf(eq.highpass)),
      y: H / 2,
      text: eq.highpass <= HP_OFF ? 'Off' : hz(eq.highpass),
      move: (x) => patch('eq', { highpass: Math.round(Math.max(HP_OFF, Math.min(1000, fOf(x)))) }),
      nudge: (d) => patch('eq', { highpass: Math.round(Math.max(HP_OFF, Math.min(1000, eq.highpass * 1.06 ** d))) }),
      reset: () => patch('eq', { highpass: HP_OFF }),
    },
    {
      id: 'bass',
      label: 'Bass',
      x: xOf(BASS_FREQ),
      y: yOf(eq.bass),
      text: `${signed(eq.bass)} dB`,
      move: (_, y) => patch('eq', { bass: half(dOf(y)) }),
      nudge: (d) => patch('eq', { bass: half(eq.bass + d / 2) }),
      reset: () => patch('eq', { bass: 0 }),
    },
    ...EQ_BANDS.map((b, i) => ({
      id: `b${i}`,
      label: `${hz(b.freq)} band`,
      x: xOf(b.freq),
      y: yOf(eq.bands[i]),
      text: `${signed(eq.bands[i])} dB`,
      move: (_: number, y: number) => setBand(i, dOf(y)),
      nudge: (d: number) => setBand(i, eq.bands[i] + d / 2),
      reset: () => setBand(i, 0),
    })),
    {
      id: 'treble',
      label: 'Treble',
      x: xOf(TREBLE_FREQ),
      y: yOf(eq.treble),
      text: `${signed(eq.treble)} dB`,
      move: (_, y) => patch('eq', { treble: half(dOf(y)) }),
      nudge: (d) => patch('eq', { treble: half(eq.treble + d / 2) }),
      reset: () => patch('eq', { treble: 0 }),
    },
    {
      id: 'lp',
      label: 'Low-pass',
      horizontal: true,
      x: Math.min(W - 9, xOf(eq.lowpass)),
      y: H / 2,
      text: eq.lowpass >= LP_OFF ? 'Off' : hz(eq.lowpass),
      move: (x) => patch('eq', { lowpass: Math.round(Math.max(500, Math.min(LP_OFF, fOf(x))) / 10) * 10 }),
      nudge: (d) => patch('eq', { lowpass: Math.round(Math.max(500, Math.min(LP_OFF, eq.lowpass * 1.06 ** d)) / 10) * 10 }),
      reset: () => patch('eq', { lowpass: LP_OFF }),
    },
  ];

  const point = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H] as const;
  };
  const keys = (n: Node) => (e: KeyboardEvent) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d) {
      e.preventDefault();
      e.stopPropagation();
      n.nudge(d);
    }
  };
  const shown = nodes.find((n) => n.id === (drag ?? hot));

  return (
    <div className={cx('relative overflow-hidden rounded-xl bg-obsidian-2', !eq.on && 'opacity-45')}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="relative block w-full touch-none select-none" role="group" aria-label="Equalizer curve">
        {[-12, -6, 0, 6, 12].map((d) => (
          <g key={d}>
            <line x1="0" x2={W} y1={yOf(d)} y2={yOf(d)} className="stroke-fg" strokeOpacity={d === 0 ? 0.14 : 0.05} />
            {d !== 0 && (
              <text x="6" y={yOf(d) - 4} fontSize="10" className="readout fill-ink-3">
                {signed(d)}
              </text>
            )}
          </g>
        ))}
        {[50, 100, 200, 500, 1000, 2000, 5000, 10000].map((f) => (
          <g key={f}>
            <line x1={xOf(f)} x2={xOf(f)} y1="0" y2={H} className="stroke-fg" strokeOpacity=".04" />
            <text x={xOf(f) + 4} y={H - 6} fontSize="10" className="readout fill-ink-3">
              {f >= 1000 ? `${f / 1000}k` : f}
            </text>
          </g>
        ))}
        <path d={`${path}L${W} ${H}L0 ${H}Z`} className="fill-accent" fillOpacity=".07" />
        <path d={path} fill="none" className="stroke-accent" strokeWidth="2.2" />
        {nodes.map((n) => (
          <g
            key={n.id}
            tabIndex={0}
            role="slider"
            aria-label={n.label}
            aria-valuetext={n.text}
            aria-valuenow={0}
            className={cx('outline-none', n.horizontal ? 'cursor-ew-resize' : 'cursor-ns-resize')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag(n.id);
            }}
            onPointerMove={(e) => drag === n.id && n.move(...point(e))}
            onPointerUp={() => setDrag(null)}
            onPointerCancel={() => setDrag(null)}
            onPointerEnter={() => setHot(n.id)}
            onPointerLeave={() => setHot(null)}
            onFocus={() => setHot(n.id)}
            onBlur={() => setHot(null)}
            onDoubleClick={n.reset}
            onKeyDown={keys(n)}
          >
            <circle cx={n.x} cy={n.y} r="20" fill="transparent" />
            {n.horizontal ? (
              <rect
                x={n.x - 5}
                y={n.y - 14}
                width="10"
                height="28"
                rx="5"
                className={shown?.id === n.id ? 'fill-ink stroke-obsidian-2' : 'fill-sage stroke-obsidian-2'}
                strokeWidth="2"
              />
            ) : (
              <circle
                cx={n.x}
                cy={n.y}
                r={shown?.id === n.id ? 9 : 7}
                className={shown?.id === n.id ? 'fill-ink stroke-obsidian-2' : 'fill-accent stroke-obsidian-2'}
                strokeWidth="2.5"
              />
            )}
          </g>
        ))}
      </svg>
      <p className="pointer-events-none absolute top-2 right-3 text-xs text-ink-3" aria-live="off">
        {shown ? (
          <>
            {shown.label} <span className="readout ml-1 text-ink">{shown.text}</span>
          </>
        ) : (
          'Drag a point. Double-click to reset it.'
        )}
      </p>
    </div>
  );
}
