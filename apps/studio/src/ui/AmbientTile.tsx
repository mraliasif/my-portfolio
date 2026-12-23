import {
  Activity, AppWindow, AudioLines, AudioWaveform, Bell, Bird, Building2, CloudLightning, CloudRain, CloudRainWind,
  Coffee, Droplets, Flame, Flower2, LoaderCircle, MoonStar, Play, Repeat, Sparkles, Square, TrainFront, Trees, Waves,
  Wind, type LucideIcon,
} from 'lucide-react';
import type { AMBIENT } from '../ambient/catalog.ts';
import { ambientOf } from '../state/settings.ts';
import { setAmbient, toggleAudition, useStudio } from '../state/store.ts';
import { cx, Slider, Switch } from './controls.tsx';

const ICONS: Record<(typeof AMBIENT)[number]['icon'], LucideIcon> = {
  Activity, AppWindow, AudioLines, AudioWaveform, Bell, Bird, Building2, CloudLightning, CloudRain, CloudRainWind,
  Coffee, Droplets, Flame, Flower2, MoonStar, Sparkles, TrainFront, Trees, Waves, Wind,
};

export function AmbientTile({ info }: { info: (typeof AMBIENT)[number] }) {
  const mix = useStudio((s) => ambientOf(s.settings, info.id));
  const heard = useStudio((s) => !!s.auditions[info.id]);
  const making = useStudio((s) => s.beds[info.id] === 'loading');
  const Icon = ICONS[info.icon];
  return (
    <div
      className={cx(
        'rounded-2xl border p-3.5 transition-colors duration-200',
        mix.on ? 'border-sage/45 bg-sage/[0.09]' : 'border-fg/[0.055] bg-obsidian-2/60',
        !mix.on && !heard && 'is-off',
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cx(
            'grid size-9 shrink-0 place-items-center rounded-xl transition-colors',
            mix.on || heard ? 'bg-sage/25 text-accent-bright' : 'bg-card-2 text-ink-3',
          )}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-ink">{info.name}</h3>
          <p className="truncate text-xs text-ink-3">{info.hint}</p>
        </div>
        <Switch on={mix.on} onChange={(on) => setAmbient(info.id, { on })} label={`${info.name} in the mix`} />
      </div>
      <div className="mt-2 flex items-center gap-1">
        <button
          type="button"
          className={cx('icon-btn', heard && 'bg-fg/5 text-ink')}
          onClick={() => void toggleAudition(info.id)}
          aria-label={heard ? `Stop ${info.name}` : `Play ${info.name} on its own`}
          title={heard ? 'Stop' : 'Play on its own'}
        >
          {making ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : heard ? (
            <Square size={14} fill="currentColor" />
          ) : (
            <Play size={16} fill="currentColor" />
          )}
        </button>
        <button
          type="button"
          className={cx('icon-btn', mix.loop && 'text-accent-bright')}
          aria-pressed={mix.loop}
          onClick={() => setAmbient(info.id, { loop: !mix.loop })}
          aria-label={`Loop ${info.name}`}
          title={mix.loop ? 'Loops until you stop' : 'Plays once'}
        >
          <Repeat size={16} />
        </button>
        <Slider
          hideLabel
          className="min-w-0 flex-1 [--knob:var(--color-sage)] [--lit:var(--color-sage)]"
          label={`${info.name} volume`}
          value={mix.volume}
          min={0}
          max={100}
          reset={50}
          format={(v) => `${v}%`}
          onChange={(volume) => setAmbient(info.id, { volume })}
        />
        <span className="readout w-9 text-right text-xs text-ink-2">{mix.volume}%</span>
      </div>
    </div>
  );
}
