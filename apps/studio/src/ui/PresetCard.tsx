import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Preset } from '../state/presets.ts';
import { choosePreset, isPresetLive, useStudio } from '../state/store.ts';
import { cx } from './controls.tsx';
import { PresetGlyph } from './PresetGlyph.tsx';

export function PresetCard({ preset, compact, footer }: { preset: Preset; compact?: boolean; footer?: ReactNode }) {
  const live = useStudio((s) => isPresetLive(s.settings, preset));
  return (
    <div className={cx('relative', compact && 'w-[148px] shrink-0 snap-start')}>
      <button
        type="button"
        onClick={() => choosePreset(preset)}
        aria-pressed={live}
        className={cx(
          'group flex h-full w-full flex-col rounded-2xl border text-left transition-colors duration-200',
          compact ? 'p-3' : 'p-4',
          !!footer && 'pb-14',
          live
            ? 'border-violet/60 bg-violet/10 shadow-[0_0_28px_-10px_rgb(165_145_255/0.7)]'
            : 'border-white/[0.055] bg-ink-850 hover:border-white/20 hover:bg-ink-800',
        )}
      >
        <PresetGlyph
          settings={preset.settings}
          className={cx('w-full', compact ? 'mb-2 h-10' : 'mb-4 h-16', !live && 'opacity-80 group-hover:opacity-100')}
        />
        <span className="flex items-center gap-1.5 text-sm font-semibold text-mist-50">
          <span className="truncate">{preset.name}</span>
          {live && <Check size={14} className="shrink-0 text-violet" aria-hidden="true" />}
        </span>
        <span className={cx('mt-0.5 text-mist-400', compact ? 'line-clamp-2 text-xs' : 'text-[13px]')}>{preset.character}</span>
      </button>
      {footer && <div className="absolute right-3 bottom-3 left-3 flex justify-end">{footer}</div>}
    </div>
  );
}
