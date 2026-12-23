import { Pause, Play, Repeat, Square, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import { player, SAMPLE_RATE } from '../audio/player.ts';
import { seek, setCompare, setRepeat, setVolume, stop, stopAuditions, timeScale, togglePlay, useStudio } from '../state/store.ts';
import { cx, Slider, useFrame } from './controls.tsx';
import { clock } from './format.ts';

export function CompareToggle({ className }: { className?: string }) {
  const compare = useStudio((s) => s.compare);
  const off = useStudio((s) => !s.track);
  return (
    <div className={cx('flex rounded-[10px] bg-ink-900 p-0.5', className)} role="group" aria-label="Compare with the original">
      {([true, false] as const).map((v) => (
        <button
          key={String(v)}
          type="button"
          disabled={off}
          aria-pressed={compare === v}
          onClick={() => setCompare(v)}
          className={cx(
            'h-8 rounded-lg px-3 text-[13px] transition-colors disabled:opacity-40',
            compare === v ? (v ? 'bg-ink-600 text-mist-50' : 'bg-violet/25 text-mist-50') : 'text-mist-400 hover:text-mist-50',
          )}
        >
          {v ? 'Original' : 'Edited'}
        </button>
      ))}
    </div>
  );
}

export function PlayerBar() {
  const track = useStudio((s) => s.track);
  const playing = useStudio((s) => s.playing);
  const repeat = useStudio((s) => s.repeat);
  const volume = useStudio((s) => s.volume);
  const heard = useStudio((s) => Object.values(s.auditions).filter(Boolean).length);
  const now = useRef<HTMLSpanElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLInputElement>(null);
  const [lastVolume, setLast] = useState(0.85);
  const frames = track?.frames ?? 0;

  useFrame(() => {
    const scale = timeScale(useStudio.getState());
    const p = frames ? player.position(frames) : 0;
    const a = clock(p / SAMPLE_RATE / scale);
    const b = clock(frames / SAMPLE_RATE / scale);
    if (now.current && now.current.textContent !== a) now.current.textContent = a;
    if (total.current && total.current.textContent !== b) total.current.textContent = b;
    if (bar.current) {
      const x = frames ? p / frames : 0;
      bar.current.value = String(x * 1000);
      bar.current.style.setProperty('--b', x > 0 ? `calc(${x} * (100% - 16px) + 8px)` : '0%');
      bar.current.setAttribute('aria-valuetext', `${a} of ${b}`);
    }
  });

  const Vol = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div
      className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 border-t border-white/[0.07] bg-ink-900/92 backdrop-blur-xl lg:bottom-0"
      role="region"
      aria-label="Player"
    >
      <div className="mx-auto grid grid-cols-[auto_1fr] items-center gap-x-4 px-4 py-2 sm:px-6 lg:h-[76px] lg:grid-cols-[150px_1fr_auto] lg:gap-x-5 xl:grid-cols-[minmax(180px,260px)_1fr_auto] xl:gap-x-8 lg:py-0">
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-sm font-medium text-mist-50">{track ? track.project.title : 'No track loaded'}</p>
          {heard ? (
            <button type="button" className="text-xs text-dusk underline-offset-2 hover:underline" onClick={stopAuditions}>
              Stop {heard} ambient {heard === 1 ? 'preview' : 'previews'}
            </button>
          ) : (
            <p className="truncate text-xs text-mist-400">{track ? track.project.fileName : 'Add a song to start'}</p>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <PlayButton playing={playing} disabled={!track} />
          <button type="button" className="icon-btn" onClick={stop} disabled={!track} aria-label="Stop">
            <Square size={16} fill="currentColor" />
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          <div className="hidden items-center gap-1 lg:flex">
            <button type="button" className="icon-btn" onClick={stop} disabled={!track} aria-label="Stop">
              <Square size={16} fill="currentColor" />
            </button>
            <PlayButton playing={playing} disabled={!track} />
            <button
              type="button"
              className={cx('icon-btn', repeat && 'text-violet')}
              onClick={() => setRepeat(!repeat)}
              aria-pressed={repeat}
              aria-label="Repeat track"
            >
              <Repeat size={16} />
            </button>
          </div>
          <span ref={now} className="readout w-11 text-right text-xs text-mist-50">
            0:00
          </span>
          <input
            ref={bar}
            type="range"
            className="slider min-w-0 flex-1"
            style={{ '--a': '0%', '--b': '0%' } as CSSProperties}
            min={0}
            max={1000}
            step={0.5}
            defaultValue={0}
            disabled={!track}
            aria-label="Track progress"
            onChange={(e) => seek((Number(e.target.value) / 1000) * frames)}
          />
          <span ref={total} className="readout w-11 text-xs text-mist-400">
            0:00
          </span>
        </div>

        <div className="hidden items-center gap-5 lg:flex">
          <CompareToggle />
          <div className="flex w-28 items-center gap-1 xl:w-36">
            <button
              type="button"
              className="icon-btn"
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              onClick={() => {
                if (volume > 0) setLast(volume);
                setVolume(volume > 0 ? 0 : lastVolume);
              }}
            >
              <Vol size={18} />
            </button>
            <Slider
              hideLabel
              className="flex-1"
              label="Volume"
              value={Math.round(volume * 100)}
              min={0}
              max={100}
              format={(v) => `${v}%`}
              onChange={(v) => setVolume(v / 100)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PlayButton({ playing, disabled }: { playing: boolean; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={() => void togglePlay()}
      disabled={disabled}
      aria-label={playing ? 'Pause' : 'Play'}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-mist-50 text-ink-950 transition-transform duration-150 hover:scale-105 disabled:opacity-35 disabled:hover:scale-100"
    >
      {playing ? <Pause size={19} fill="currentColor" strokeWidth={1} /> : <Play size={19} fill="currentColor" className="translate-x-px" />}
    </button>
  );
}
