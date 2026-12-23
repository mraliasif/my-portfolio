import { AudioLines, CloudRain, Disc3, House, Library, X, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { player } from '../audio/player.ts';
import {
  dismissToast, go, redo, seek, setCompare, timeScale, togglePlay, undo, useStudio, type View,
} from '../state/store.ts';
import { cx } from './controls.tsx';
import { useWindowDrop } from './Dropzone.tsx';
import { ExportDialog } from './ExportDialog.tsx';
import { Ambient, Creations, Home, Presets } from './pages/Others.tsx';
import { Studio } from './pages/Studio.tsx';
import { PlayerBar } from './PlayerBar.tsx';

const NAV: { id: View; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', short: 'Home', icon: House },
  { id: 'studio', label: 'My Studio', short: 'Studio', icon: AudioLines },
  { id: 'presets', label: 'Presets', short: 'Presets', icon: Disc3 },
  { id: 'ambient', label: 'Ambient Sounds', short: 'Ambient', icon: CloudRain },
  { id: 'creations', label: 'My Creations', short: 'Creations', icon: Library },
];

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el instanceof HTMLInputElement && el.type !== 'range' && el.type !== 'radio';
      const s = useStudio.getState();
      if (typing || s.exportOpen) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) {
        e.preventDefault();
        if (k === 'y' || e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || !s.track) return;
      if (k === ' ' && !(el instanceof HTMLButtonElement)) {
        e.preventDefault();
        void togglePlay();
      } else if (k === 'c') setCompare(!s.compare);
      else if ((k === 'arrowleft' || k === 'arrowright') && !(el instanceof HTMLInputElement)) {
        const d = (k === 'arrowleft' ? -5 : 5) * 44100 * timeScale(s);
        seek(player.position(s.track.frames) + d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  const view = useStudio((s) => s.view);
  const loading = useStudio((s) => s.loading);
  const hasTrack = useStudio((s) => !!s.track);
  const over = useWindowDrop();
  useShortcuts();

  return (
    <div className="lg:grid lg:grid-cols-[216px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/5 px-3.5 pt-6 pb-24 lg:flex">
        <a href="#home" className="mb-8 px-3 text-[17px] leading-[1.15] font-semibold tracking-tight text-mist-50">
          Slowed
          <span className="block text-violet [text-shadow:7px_0_9px_rgb(165_145_255/0.38),15px_0_16px_rgb(165_145_255/0.2)]">+ Reverb</span>
          <span className="mt-1 block text-xs font-normal tracking-normal text-mist-400">Studio</span>
        </a>
        <nav className="grid gap-1" aria-label="Main">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              aria-current={view === n.id ? 'page' : undefined}
              className={cx(
                'flex h-10 items-center gap-3 rounded-[10px] px-3 transition-colors',
                view === n.id ? 'bg-white/[0.07] font-medium text-mist-50' : 'text-mist-400 hover:bg-white/4 hover:text-mist-50',
              )}
            >
              <n.icon size={18} className={view === n.id ? 'text-violet' : undefined} aria-hidden="true" />
              {n.label}
            </a>
          ))}
        </nav>
        <dl className="mt-auto grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 px-3 text-xs text-mist-400">
          {[
            ['Space', 'Play or pause'],
            ['C', 'Compare'],
            ['← →', 'Skip 5 s'],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="readout text-[10px] leading-[18px] text-mist-200">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </aside>

      <main className="mx-auto w-full max-w-[1280px] min-w-0 px-4 pt-6 pb-44 sm:px-6 lg:px-8 lg:pt-7 lg:pb-28">
        {view === 'home' && <Home />}
        {view === 'studio' && <Studio />}
        {view === 'presets' && <Presets />}
        {view === 'ambient' && <Ambient />}
        {view === 'creations' && <Creations />}
      </main>

      <PlayerBar />
      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(56px+env(safe-area-inset-bottom))] grid-cols-5 border-t border-white/5 bg-ink-900 pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Main"
      >
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => go(n.id)}
            aria-current={view === n.id ? 'page' : undefined}
            className={cx('grid place-items-center content-center gap-0.5 text-[11px]', view === n.id ? 'text-mist-50' : 'text-mist-400')}
          >
            <n.icon size={19} className={view === n.id ? 'text-violet' : undefined} aria-hidden="true" />
            {n.short}
          </button>
        ))}
      </nav>

      <ExportDialog />
      <Toasts />
      {loading && (hasTrack || (view !== 'home' && view !== 'studio')) && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/70 backdrop-blur-sm" role="status">
          <p className="card px-6 py-4 text-mist-50">{loading}</p>
        </div>
      )}
      {over && (
        <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-3xl border-2 border-dashed border-violet bg-ink-950/80">
          <p className="text-xl font-semibold text-mist-50">Drop to load this track</p>
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const toasts = useStudio((s) => s.toasts);
  return (
    <div
      className="fixed right-4 bottom-[132px] left-4 z-50 grid justify-items-center gap-2 sm:left-auto sm:justify-items-end lg:bottom-[92px]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            'rise flex max-w-md items-start gap-3 rounded-xl border bg-ink-800 py-2.5 pr-2 pl-4 text-[13px] shadow-xl shadow-black/40',
            t.tone === 'error' ? 'border-rose/40 text-rose' : 'border-white/10 text-mist-50',
          )}
        >
          <span className="py-1">{t.text}</span>
          <button type="button" className="icon-btn size-7" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
