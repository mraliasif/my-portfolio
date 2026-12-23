import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { toggleTheme, useTheme } from './theme.ts';

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  /** Double-click target. */
  reset?: number;
  /** Light the track from this value instead of from the left. */
  center?: number;
  /** Logarithmic travel, for frequencies and times. */
  log?: boolean;
  hint?: string;
  hideLabel?: boolean;
  className?: string;
}

const STEPS = 1000;
/** Where the 16px thumb's centre sits at a given fraction of the travel. */
const along = (x: number) => (x <= 0 ? '0%' : `calc(${x.toFixed(4)} * (100% - 16px) + 8px)`);

export function Slider(p: SliderProps) {
  const id = useId();
  const { value, min, max, step = 1, log } = p;
  const toPos = (v: number) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const fromPos = (x: number) => {
    const v = min * Math.pow(max / min, x);
    return Math.min(max, Math.max(min, Math.round(v / step) * step));
  };
  const pos = Math.min(1, Math.max(0, toPos(value)));
  const mid = p.center === undefined ? 0 : toPos(p.center);
  const style = {
    '--a': along(Math.min(pos, mid)),
    '--b': along(Math.max(pos, mid)),
  } as CSSProperties;
  return (
    <div className={p.className}>
      {!p.hideLabel && (
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="cursor-default truncate text-[13px] text-ink-2" title={p.hint}>
            {p.label}
          </label>
          <ValueField {...p} />
        </div>
      )}
      <input
        id={id}
        className="slider"
        type="range"
        style={style}
        min={log ? 0 : min}
        max={log ? STEPS : max}
        step={log ? 1 : step}
        value={log ? Math.round(pos * STEPS) : value}
        aria-label={p.hideLabel ? p.label : undefined}
        aria-valuetext={p.format(value)}
        onChange={(e) => {
          const v = Number(e.target.value);
          p.onChange(log ? fromPos(v / STEPS) : v);
        }}
        onDoubleClick={() => p.reset !== undefined && p.onChange(p.reset)}
      />
    </div>
  );
}

/** The number beside a slider. Click it to type an exact value. */
export function ValueField({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  className,
}: Pick<SliderProps, 'label' | 'value' | 'min' | 'max' | 'step' | 'format' | 'onChange' | 'className'>) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const v = parseFloat(draft.replace(',', '.').replace('−', '-'));
    if (Number.isFinite(v)) {
      const k = /k/i.test(draft) ? 1000 : 1;
      const digits = Math.max(0, Math.ceil(-Math.log10(step)));
      onChange(Number(Math.min(max, Math.max(min, v * k)).toFixed(digits)));
    }
    setDraft(null);
  };
  const shown = draft ?? format(value);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={`${label}, exact value`}
      title="Click to type a value"
      className={cx(
        'readout rounded-md border border-transparent bg-transparent px-1 text-right text-xs text-ink hover:border-line-strong focus:border-accent focus:bg-obsidian focus:outline-none',
        className,
      )}
      style={{ width: `${Math.max(4, shown.length) + 1.6}ch` }}
      value={shown}
      onFocus={(e) => {
        setDraft(String(value));
        const el = e.currentTarget;
        requestAnimationFrame(() => el.select());
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          const el = e.currentTarget;
          requestAnimationFrame(() => el.blur());
        }
      }}
    />
  );
}

export function Switch({
  on,
  onChange,
  label,
  showLabel,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  showLabel?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={showLabel ? undefined : label}
      onClick={() => onChange(!on)}
      className="group inline-flex min-h-6 shrink-0 items-center gap-2.5 text-[13px] text-ink-2"
    >
      {showLabel && <span>{label}</span>}
      <span
        className={cx(
          'relative h-5 w-9 rounded-full transition-colors duration-200',
          on ? 'bg-accent-deep shadow-[0_0_14px_-2px_var(--glow)]' : 'bg-line-strong group-hover:bg-ink-3/50',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 left-0.5 size-4 rounded-full bg-knob transition-transform duration-200',
            on && 'translate-x-4',
          )}
        />
      </span>
    </button>
  );
}

export function Panel({
  title,
  on,
  onToggle,
  aside,
  children,
  className,
}: {
  title: string;
  on?: boolean;
  onToggle?: (on: boolean) => void;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('card p-5', on === false && 'is-off', className)} aria-label={title}>
      <header className="mb-4 flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <div className="flex items-center gap-3">
          {aside}
          {onToggle && <Switch on={!!on} onChange={onToggle} label={`${title} on`} />}
        </div>
      </header>
      {children}
    </section>
  );
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      onClick={onClick}
      className={cx(
        'h-8 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
        active
          ? 'border-accent/60 bg-accent/15 text-ink'
          : 'border-fg/8 bg-card-2/70 text-ink-2 hover:border-fg/20 hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

/** Two-step delete, so nothing is lost to a stray click. */
export function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      aria-label={armed ? undefined : `Delete ${label}`}
      onClick={() => (armed ? onDelete() : setArmed(true))}
      className={cx(
        'h-9 rounded-lg px-2.5 text-[13px] transition-colors',
        armed ? 'bg-rose/15 font-medium text-rose' : 'text-ink-3 hover:bg-fg/5 hover:text-ink',
      )}
    >
      {armed ? 'Delete for good?' : 'Delete'}
    </button>
  );
}

/** Run a callback every animation frame while mounted. */
export function useFrame(fn: (dt: number) => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    const loop = (t: number) => {
      ref.current(Math.min(0.1, (t - last) / 1000));
      last = t;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Size a canvas to its box at device resolution; returns a ref and the live size. */
export function useCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, h: 0, dirty: true });
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(1, Math.round(r.width * d));
      c.height = Math.max(1, Math.round(r.height * d));
      c.getContext('2d')!.setTransform(d, 0, 0, d, 0, 0);
      size.current = { w: r.width, h: r.height, dirty: true };
    };
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    fit();
    return () => ro.disconnect();
  }, []);
  return { ref, size };
}

/** The portfolio's half-moon switch. One setting covers the whole site. */
export function ThemeToggle({ className }: { className?: string }) {
  const label = `Switch to ${useTheme() === 'dark' ? 'light' : 'dark'} mode`;
  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={cx('theme-toggle', className)}>
      <span aria-hidden="true">◐</span>
    </button>
  );
}
