import { useRef, useState } from 'react';
import { player, SAMPLE_RATE } from '../audio/player.ts';
import { useStudio } from '../state/store.ts';
import { cx, useCanvas, useFrame } from './controls.tsx';
import { fade, palette } from './theme.ts';

const LO = 28;
const HI = 18000;
const freq = new Uint8Array(2048);
const wave = new Float32Array(4096);

/** Energy per log-spaced band, straight from the engine's output. */
export function readBands(n: number, out: Float32Array): boolean {
  const a = player.analyser;
  if (!a) return false;
  a.getByteFrequencyData(freq);
  const bin = SAMPLE_RATE / a.fftSize;
  let any = false;
  for (let i = 0; i < n; i++) {
    const f0 = LO * Math.pow(HI / LO, i / n) / bin;
    const f1 = LO * Math.pow(HI / LO, (i + 1) / n) / bin;
    let v: number;
    if (f1 - f0 < 1.5) {
      const x = (f0 + f1) / 2;
      const k = Math.floor(x);
      v = freq[k] + (freq[k + 1] - freq[k]) * (x - k);
    } else {
      v = 0;
      for (let k = Math.floor(f0); k < f1; k++) if (freq[k] > v) v = freq[k];
    }
    out[i] = v / 255;
    if (v > 0) any = true;
  }
  return any;
}

export function Analyser() {
  const { ref, size } = useCanvas();
  const [mode, setMode] = useState<'spectrum' | 'scope'>('spectrum');
  const bands = useRef(new Float32Array(256));
  const caps = useRef(new Float32Array(256));
  const meter = useRef<HTMLDivElement>(null);
  const limit = useRef<HTMLSpanElement>(null);
  const level = useRef(0);
  const hold = useRef(0);

  useFrame((dt) => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const { w, h } = size.current;
    g.clearRect(0, 0, w, h);
    const colors = palette();
    const st = player.status;
    const live = performance.now() > 0 && player.analyser;
    level.current = Math.max(live ? st.peak : 0, level.current - dt * 1.6);
    if (meter.current) {
      const dbv = 20 * Math.log10(Math.max(1e-4, level.current));
      meter.current.style.transform = `scaleX(${Math.max(0, Math.min(1, (dbv + 48) / 48))})`;
    }
    hold.current = st.limiting < 0.89 ? 0.5 : Math.max(0, hold.current - dt);
    if (limit.current) limit.current.style.opacity = hold.current > 0 ? '1' : '0.25';

    if (mode === 'scope') {
      g.strokeStyle = colors.accent;
      g.lineWidth = 1.5;
      g.beginPath();
      if (player.analyser) player.analyser.getFloatTimeDomainData(wave);
      let s = 0;
      for (let i = 1; i < 1500; i++)
        if (wave[i - 1] <= 0 && wave[i] > 0) {
          s = i;
          break;
        }
      const m = 1600;
      for (let x = 0; x <= w; x += 1.5) {
        const v = wave[s + Math.floor((x / w) * m)] ?? 0;
        const y = h / 2 - v * h * 0.47;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      return;
    }
    const n = Math.min(140, Math.floor(w / 7));
    readBands(n, bands.current);
    const bw = w / n;
    const grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, colors.sage);
    grad.addColorStop(1, colors.accent);
    g.fillStyle = grad;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const v = bands.current[i];
      g.roundRect(i * bw + 1, h - Math.max(1.5, v * (h - 4)), bw - 2, Math.max(1.5, v * (h - 4)), 1.5);
    }
    g.fill();
    g.fillStyle = fade(colors.ink, 0.5);
    for (let i = 0; i < n; i++) {
      caps.current[i] = Math.max(bands.current[i], caps.current[i] - dt * 0.45);
      if (caps.current[i] > 0.02) g.fillRect(i * bw + 1, h - caps.current[i] * (h - 4) - 2, bw - 2, 1);
    }
  });

  const playing = useStudio((s) => s.playing);
  return (
    <div>
      <canvas ref={ref} className="block h-16 w-full" aria-label={mode === 'spectrum' ? 'Live spectrum' : 'Live waveform'} role="img" />
      <div className="mt-2.5 flex items-center gap-4">
        <div className="flex rounded-lg bg-obsidian-2 p-0.5" role="group" aria-label="Visualizer">
          {(['spectrum', 'scope'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={cx(
                'h-7 rounded-md px-2.5 text-xs transition-colors',
                mode === m ? 'bg-line text-ink' : 'text-ink-3 hover:text-ink',
              )}
            >
              {m === 'spectrum' ? 'Spectrum' : 'Scope'}
            </button>
          ))}
        </div>
        <div className="flex flex-1 items-center gap-2.5" aria-hidden="true">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-obsidian-2">
            <div
              ref={meter}
              className={cx('h-full origin-left rounded-full bg-linear-to-r from-sage to-accent', !playing && 'opacity-80')}
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
          <span
            ref={limit}
            className="readout text-[10px] text-accent opacity-25 transition-opacity"
            title="Lights when the limiter is holding back peaks. Lower the output if it stays on."
          >
            LIMIT
          </span>
        </div>
      </div>
    </div>
  );
}
