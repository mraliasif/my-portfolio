import { Download, FolderOpen, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PRESETS } from '../../state/presets.ts';
import { activeEffects } from '../../state/settings.ts';
import {
  ambientName, openExport, redo, renameTrack, resetAll, savePreset, undo, useStudio, type Tab, type Track,
} from '../../state/store.ts';
import { Analyser } from '../Analyser.tsx';
import { cx } from '../controls.tsx';
import { BrowseButton, Dropzone } from '../Dropzone.tsx';
import { bytes, clock } from '../format.ts';
import { AmbientMixer, EffectsPanel, LofiPanel, ReverbPanel, TimePanel, TonePanel } from '../panels/panels.tsx';
import { CompareToggle } from '../PlayerBar.tsx';
import { PresetCard } from '../PresetCard.tsx';
import { Reels } from '../Reels.tsx';
import { Waveform } from '../Waveform.tsx';

const TABS: { id: Tab; label: string; side?: boolean }[] = [
  { id: 'time', label: 'Speed', side: true },
  { id: 'reverb', label: 'Reverb', side: true },
  { id: 'tone', label: 'Tone & EQ' },
  { id: 'effects', label: 'Effects' },
  { id: 'lofi', label: 'Lo-fi' },
  { id: 'ambience', label: 'Ambience' },
];

export function Studio() {
  const track = useStudio((s) => s.track);
  if (!track)
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 text-2xl font-semibold text-mist-50">My Studio</h1>
        <Dropzone />
      </div>
    );
  return <Editor track={track} />;
}

function Title({ track }: { track: Track }) {
  const [draft, setDraft] = useState<string | null>(null);
  const p = track.project;
  return (
    <div className="min-w-0 flex-1">
      <input
        aria-label="Track title"
        title="Click to rename"
        className="-ml-2 block w-full truncate rounded-lg border border-transparent bg-transparent px-2 text-xl font-semibold text-mist-50 hover:border-ink-600 focus:border-violet focus:outline-none sm:text-2xl"
        value={draft ?? p.title}
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null) renameTrack(draft);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <p className="mt-0.5 truncate text-[13px] text-mist-400">
        {p.fileName} <span className="mx-1 text-ink-600">/</span> {clock(p.duration)}{' '}
        <span className="mx-1 text-ink-600">/</span> {bytes(p.fileSize)}
      </p>
    </div>
  );
}

function Editor({ track }: { track: Track }) {
  const tab = useStudio((s) => s.tab);
  const settings = useStudio((s) => s.settings);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const compare = useStudio((s) => s.compare);
  const active = activeEffects(settings, ambientName);
  const side = tab === 'time' || tab === 'reverb';
  const right = side ? 'tone' : tab;
  const setTab = (t: Tab) => useStudio.setState({ tab: t });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Reels className="hidden h-14 sm:block" />
        <Title track={track} />
        <div className="flex w-full items-center gap-1 sm:w-auto">
          <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 size={18} />
          </button>
          <button type="button" className="icon-btn" onClick={resetAll} disabled={active.length === 0} aria-label="Reset all settings" title="Reset all settings">
            <RotateCcw size={17} />
          </button>
          <BrowseButton className="icon-btn" title="Load another track">
            <FolderOpen size={18} />
            <span className="sr-only">Load another track</span>
          </BrowseButton>
          <button type="button" className="btn btn-primary ml-auto h-10 px-5 sm:ml-2" onClick={openExport}>
            <Download size={17} /> Export
          </button>
        </div>
      </header>

      <section className="card p-4" aria-label="Waveform">
        <Waveform track={track} />
        <div className="mt-3 border-t border-white/5 pt-3">
          <Analyser />
        </div>
      </section>

      <div className="flex min-h-8 flex-wrap items-center gap-1.5" aria-label="Active effects" role="group">
        <CompareToggle className="mr-1 lg:hidden" />
        {compare ? (
          <p className="text-[13px] text-mist-400">Hearing the original. Switch to Edited to hear your changes.</p>
        ) : active.length ? (
          active.map((e) => (
            <button
              key={e.label}
              type="button"
              onClick={() => setTab(e.key)}
              className="flex h-7 items-center gap-2 rounded-full bg-violet/12 px-2.5 text-xs text-mist-50 transition-colors hover:bg-violet/22"
            >
              <span className="size-1.5 rounded-full bg-violet shadow-[0_0_8px_1px_rgb(165_145_255/0.8)]" />
              {e.label}
            </button>
          ))
        ) : (
          <p className="text-[13px] text-mist-400">No effects yet. Start with a preset, or move any slider.</p>
        )}
      </div>

      <PresetStrip />

      <div
        className="strip sticky top-0 z-20 -mx-4 flex gap-1 overflow-x-auto bg-ink-950/92 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden"
        role="tablist"
        aria-label="Editing panels"
      >
        {TABS.map((t) => (
          <TabButton key={t.id} label={t.label} on={tab === t.id} busy={active.some((a) => a.key === t.id)} onClick={() => setTab(t.id)} />
        ))}
      </div>

      <div className="grid items-start gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className={cx('gap-4 lg:grid', side ? 'grid' : 'hidden')}>
          <div className={cx(tab !== 'time' && 'hidden lg:block')}>
            <TimePanel />
          </div>
          <div className={cx(tab !== 'reverb' && 'hidden lg:block')}>
            <ReverbPanel />
          </div>
        </div>
        <div className={cx('min-w-0', side && 'hidden lg:block')}>
          <div className="mb-3 hidden gap-1 lg:flex" role="tablist" aria-label="Sound panels">
            {TABS.filter((t) => !t.side).map((t) => (
              <TabButton key={t.id} label={t.label} on={right === t.id} busy={active.some((a) => a.key === t.id)} onClick={() => setTab(t.id)} />
            ))}
          </div>
          {right === 'tone' && <TonePanel />}
          {right === 'effects' && <EffectsPanel />}
          {right === 'lofi' && <LofiPanel />}
          {right === 'ambience' && <AmbientMixer />}
        </div>
      </div>
    </div>
  );
}

function TabButton({ label, on, busy, onClick }: { label: string; on: boolean; busy: boolean; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  // On phones the tab bar scrolls; keep the open tab in sight.
  useEffect(() => {
    const el = ref.current;
    const bar = el?.parentElement;
    if (on && el && bar && bar.scrollWidth > bar.clientWidth)
      bar.scrollTo({ left: el.offsetLeft - (bar.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [on]);
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={on}
      onClick={onClick}
      className={cx(
        'flex h-9 shrink-0 items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-medium transition-colors',
        on ? 'bg-ink-700 text-mist-50' : 'text-mist-400 hover:bg-white/5 hover:text-mist-50',
      )}
    >
      {label}
      {busy && <span className="size-1.5 rounded-full bg-violet" aria-label="active" />}
    </button>
  );
}

function PresetStrip() {
  const custom = useStudio((s) => s.custom);
  return (
    <section aria-label="Presets">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-mist-50">Presets</h2>
        <SavePreset />
      </div>
      <div className="strip -mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {custom.map((p) => (
          <PresetCard key={p.id} preset={p} compact />
        ))}
        {PRESETS.map((p) => (
          <PresetCard key={p.id} preset={p} compact />
        ))}
      </div>
    </section>
  );
}

export function SavePreset() {
  const [name, setName] = useState<string | null>(null);
  if (name === null)
    return (
      <button type="button" className="h-8 rounded-lg px-2 text-[13px] text-violet hover:bg-violet/10" onClick={() => setName('')}>
        Save current settings
      </button>
    );
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        void savePreset(name.trim());
        setName(null);
      }}
    >
      <input
        autoFocus
        value={name}
        maxLength={40}
        placeholder="Preset name"
        aria-label="Preset name"
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setName(null)}
        className="h-8 w-40 rounded-lg border border-white/12 bg-ink-950 px-2.5 text-[13px] text-mist-50 placeholder:text-mist-400 focus:border-violet focus:outline-none"
      />
      <button type="submit" className="btn h-8 px-3 text-[13px]" disabled={!name.trim()}>
        Save preset
      </button>
    </form>
  );
}
