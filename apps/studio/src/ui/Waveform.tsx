import { ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PEAK_STEP } from '../audio/peaks.ts';
import { player, SAMPLE_RATE } from '../audio/player.ts';
import { seek, timeScale, useStudio, type Track } from '../state/store.ts';
import { useCanvas, useFrame } from './controls.tsx';
import { clock } from './format.ts';
import { fade, palette } from './theme.ts';

const BAR = 3;
const RULER = 22;
const ZOOMS = [1, 2, 4, 8, 16, 32];
const NICE = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800];

export function Waveform({ track }: { track: Track }) {
  const { ref, size } = useCanvas();
  const [zoom, setZoom] = useState(1);
  const view = useRef({ start: 0, hover: -1, drag: false, key: '' });
  const bars = useRef<{ key: string; v: Float32Array }>({ key: '', v: new Float32Array(0) });
  const { frames, peaks } = track;
  const scale = useStudio(timeScale);

  useEffect(() => {
    view.current.start = 0;
    setZoom(1);
  }, [track.project.id]);

  const span = frames / zoom;
  const clampStart = (x: number) => Math.max(0, Math.min(frames - span, x));

  const changeZoom = (z: number, anchor?: number) => {
    const at = anchor ?? player.position(frames);
    const rel = (at - view.current.start) / span;
    const next = frames / z;
    const keep = rel >= 0 && rel <= 1 ? rel : 0.5;
    view.current.start = Math.max(0, Math.min(frames - next, at - keep * next));
    setZoom(z);
  };

  const atX = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(frames - 1, view.current.start + ((clientX - r.left) / r.width) * span));
  };

  useFrame(() => {
    const c = ref.current;
    if (!c) return;
    const { w, h } = size.current;
    const v = view.current;
    const pos = player.position(frames);
    // Follow the playhead when zoomed in.
    if (zoom > 1 && !v.drag && useStudio.getState().playing) {
      const rel = (pos - v.start) / span;
      if (rel > 0.8 || rel < 0) v.start = clampStart(v.start + (pos - span * 0.35 - v.start) * (rel < 0 || rel > 1.05 ? 1 : 0.08));
    }
    const colors = palette();
    const key = `${colors.theme}|${pos.toFixed(0)}|${v.start.toFixed(0)}|${zoom}|${v.hover}|${w}|${h}|${scale}|${track.project.id}`;
    if (key === v.key && !size.current.dirty) return;
    v.key = key;
    size.current.dirty = false;

    const g = c.getContext('2d')!;
    const H = h - RULER;
    const mid = H / 2;
    const n = Math.floor(w / BAR);
    // Anchor bars to the track, not the screen, so scrolling does not shimmer.
    const per = span / n;
    const first = Math.floor(v.start / per);
    const bkey = `${track.project.id}|${n}|${zoom}|${first}`;
    if (bars.current.key !== bkey) {
      const out = new Float32Array(n + 1);
      for (let i = 0; i <= n; i++) {
        const a = Math.floor(((first + i) * per) / PEAK_STEP);
        const b = Math.max(a + 1, Math.floor(((first + i + 1) * per) / PEAK_STEP));
        let m = 0;
        let e = 0;
        for (let j = a; j < b && j < peaks.length; j++) {
          if (peaks[j] > m) m = peaks[j];
          e += peaks[j];
        }
        out[i] = 0.45 * m + 0.55 * (e / (b - a));
      }
      bars.current = { key: bkey, v: out };
    }
    const shift = ((first * per - v.start) / span) * w;
    const px = ((pos - v.start) / span) * w;

    g.clearRect(0, 0, w, h);
    const lit = g.createLinearGradient(0, 0, w, 0);
    lit.addColorStop(0, colors.sage);
    lit.addColorStop(1, colors.accent);
    const draw = (from: number, to: number, fill: string | CanvasGradient) => {
      if (to <= from) return;
      g.save();
      g.beginPath();
      g.rect(from, 0, to - from, H);
      g.clip();
      g.fillStyle = fill;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const y = Math.max(1, bars.current.v[i] * (mid - 4));
        g.roundRect(shift + i * BAR, mid - y, BAR - 1, y * 2, 1);
      }
      g.fill();
      g.restore();
    };
    draw(0, Math.min(w, px), lit);
    draw(Math.max(0, px), w, colors['line-strong']);

    if (v.hover >= 0) {
      const hx = ((v.hover - v.start) / span) * w;
      g.fillStyle = fade(colors.accent, 0.14);
      g.fillRect(Math.min(px, hx), 0, Math.abs(hx - px), H);
      g.fillStyle = fade(colors.ink, 0.55);
      g.fillRect(hx, 0, 1, H);
      const label = clock(v.hover / SAMPLE_RATE / scale);
      g.font = '11px "Bricolage Grotesque Variable", sans-serif';
      const tw = g.measureText(label).width + 12;
      const tx = Math.max(0, Math.min(w - tw, hx - tw / 2));
      g.fillStyle = colors.line;
      g.beginPath();
      g.roundRect(tx, 2, tw, 20, 6);
      g.fill();
      g.fillStyle = colors.ink;
      g.fillText(label, tx + 6, 16);
    }
    if (px >= -1 && px <= w + 1) {
      const glow = g.createLinearGradient(px - 14, 0, px + 14, 0);
      glow.addColorStop(0, fade(colors.accent, 0));
      glow.addColorStop(0.5, fade(colors.accent, 0.32));
      glow.addColorStop(1, fade(colors.accent, 0));
      g.fillStyle = glow;
      g.fillRect(px - 14, 0, 28, H);
      g.fillStyle = colors.ink;
      g.fillRect(px - 0.75, 0, 1.5, H);
    }

    // Ruler in edited time: slowing the track stretches it.
    const secs = span / SAMPLE_RATE / scale;
    const step = NICE.find((x) => (x / secs) * w > 64) ?? 3600;
    const t0 = v.start / SAMPLE_RATE / scale;
    g.font = '10px "Bricolage Grotesque Variable", sans-serif';
    for (let t = Math.ceil(t0 / step) * step; t < t0 + secs; t += step) {
      const x = ((t - t0) / secs) * w;
      g.fillStyle = colors['line-strong'];
      g.fillRect(x, H + 1, 1, 5);
      const label = step < 1 ? t.toFixed(step === 0.25 ? 2 : 1) : clock(t);
      if (x + g.measureText(label).width + 6 < w) {
        g.fillStyle = colors['ink-3'];
        g.fillText(label, x + 5, H + 14);
      }
    }
  });

  const step = 5 * SAMPLE_RATE * scale;
  return (
    <div className="relative">
      <canvas
        ref={ref}
        className="block h-[150px] w-full cursor-pointer touch-pan-y rounded-lg sm:h-[190px]"
        role="slider"
        tabIndex={0}
        aria-label="Position in track"
        aria-valuemin={0}
        aria-valuemax={Math.round(frames / SAMPLE_RATE / scale)}
        aria-valuenow={0}
        aria-valuetext="Use left and right arrows to move five seconds"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          view.current.drag = true;
          seek(atX(e.clientX));
        }}
        onPointerMove={(e) => {
          const at = atX(e.clientX);
          view.current.hover = e.pointerType === 'mouse' ? at : -1;
          if (view.current.drag) seek(at);
        }}
        onPointerUp={() => (view.current.drag = false)}
        onPointerCancel={() => (view.current.drag = false)}
        onPointerLeave={() => (view.current.hover = -1)}
        onWheel={(e) => {
          if (zoom > 1 && Math.abs(e.deltaX) > Math.abs(e.deltaY))
            view.current.start = clampStart(view.current.start + (e.deltaX / size.current.w) * span);
        }}
        onKeyDown={(e) => {
          const p = player.position(frames);
          const to = { ArrowLeft: p - step, ArrowRight: p + step, Home: 0, End: frames - 1 }[e.key];
          if (to === undefined) return;
          e.preventDefault();
          e.stopPropagation();
          seek(to);
        }}
      />
      <div className="absolute top-1 right-1 flex items-center rounded-lg bg-card/85">
        {zoom > 1 && <span className="readout pl-2.5 text-[11px] text-ink-3">{zoom}×</span>}
        <button
          type="button"
          className="icon-btn size-8"
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => changeZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])}
        >
          <ZoomOut size={16} />
        </button>
        <button
          type="button"
          className="icon-btn size-8"
          aria-label="Zoom in"
          disabled={zoom === 32}
          onClick={() => changeZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])}
        >
          <ZoomIn size={16} />
        </button>
      </div>
    </div>
  );
}
