import { Download, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { player } from '../../audio/player.ts';
import { db, type Creation, type Project } from '../../state/db.ts';
import { LOFI_PRESETS, PRESETS } from '../../state/presets.ts';
import {
  deleteCreation, deletePreset, deleteProject, go, openProject, saveBlob, toast, useStudio,
} from '../../state/store.ts';
import { DeleteButton, ThemeToggle } from '../controls.tsx';
import { Dropzone } from '../Dropzone.tsx';
import { bytes, clock, when } from '../format.ts';
import { AmbientMixer } from '../panels/panels.tsx';
import { PresetCard } from '../PresetCard.tsx';
import { Outline } from '../PresetGlyph.tsx';
import { SavePreset } from './Studio.tsx';

function Heading({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="mb-7">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-1 max-w-[62ch] text-ink-3">{sub}</p>
    </header>
  );
}

export function Home() {
  const projects = useStudio((s) => s.projects);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <div>
        <div className="flex items-start justify-between gap-4">
          <h1 className="max-w-[18ch] text-3xl leading-[1.12] font-semibold tracking-tight text-ink sm:text-[42px]">
            Slow a song down and give it room
          </h1>
          <ThemeToggle className="lg:hidden" />
        </div>
        <p className="mt-3 mb-7 max-w-[58ch] text-[15px] text-ink-3">
          Change the speed, add reverb, tape and rain, and hear it as you go. Everything runs in this browser, so your music
          never leaves your device.
        </p>
        <Dropzone />
      </div>
      {projects.length > 0 && (
        <section aria-label="Recent tracks">
          <h2 className="mb-3 text-base font-semibold text-ink">Pick up where you left off</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => void openProject(p.id)}
                className="card group p-4 text-left transition-colors hover:!border-fg/20 hover:bg-card-2"
              >
                <Outline data={p.outline} className="mb-3 h-9 w-full text-accent-deep group-hover:text-accent" />
                <span className="block truncate font-medium text-ink">{p.title}</span>
                <span className="readout text-[11px] text-ink-3">
                  {clock(p.duration)}, {when(p.updatedAt)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      <section aria-label="Presets">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-ink">Start from a sound</h2>
          <button type="button" className="text-[13px] text-accent hover:underline" onClick={() => go('presets')}>
            All presets
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {PRESETS.slice(0, 6).map((p) => (
            <PresetCard key={p.id} preset={p} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function Presets() {
  const custom = useStudio((s) => s.custom);
  return (
    <>
      <Heading title="Presets" sub="One click sets every control. Adjust anything afterwards, and undo brings back what you had." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
        <section aria-label="Your presets">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Yours</h2>
            <SavePreset />
          </div>
          {custom.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {custom.map((p) => (
                <PresetCard key={p.id} preset={p} footer={<DeleteButton label={p.name} onDelete={() => void deletePreset(p.id)} />} />
              ))}
            </div>
          ) : (
            <p className="text-ink-3">Settings you save will show up here.</p>
          )}
        </section>
        <section aria-label="Studio presets">
          <h2 className="mb-3 text-base font-semibold text-ink">Studio</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {PRESETS.map((p) => (
              <PresetCard key={p.id} preset={p} />
            ))}
          </div>
        </section>
        <section aria-label="Lo-fi textures">
          <h2 className="text-base font-semibold text-ink">Lo-fi textures</h2>
          <p className="mb-3 text-ink-3">These only change the lo-fi section, so you can layer them on any preset above.</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {LOFI_PRESETS.map((p) => (
              <PresetCard key={p.id} preset={p} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export function Ambient() {
  return (
    <>
      <Heading
        title="Ambient Sounds"
        sub="Press play to hear a sound on its own. Switch it on to mix it with your track, in playback and in the export."
      />
      <AmbientMixer wide />
    </>
  );
}

export function Creations() {
  const creations = useStudio((s) => s.creations);
  const projects = useStudio((s) => s.projects);
  return (
    <>
      <Heading title="My Creations" sub="Kept in this browser only. Clearing site data removes them, so download anything you want to keep." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
        <section aria-label="Exports">
          <h2 className="mb-3 text-base font-semibold text-ink">Exports</h2>
          {creations.length ? (
            <ul className="grid gap-2.5">
              {creations.map((c) => (
                <CreationRow key={c.id} c={c} />
              ))}
            </ul>
          ) : (
            <p className="text-ink-3">Nothing exported yet. Finished tracks are saved here.</p>
          )}
        </section>
        <section aria-label="Tracks in progress">
          <h2 className="mb-3 text-base font-semibold text-ink">Tracks in progress</h2>
          {projects.length ? (
            <ul className="grid gap-2.5">
              {projects.map((p) => (
                <ProjectRow key={p.id} p={p} />
              ))}
            </ul>
          ) : (
            <p className="text-ink-3">Tracks you upload are kept here with their settings.</p>
          )}
        </section>
      </div>
    </>
  );
}

const row = 'card flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5 sm:flex-nowrap';

function CreationRow({ c }: { c: Creation }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const getBlob = async () => {
    const b = await (await db()).get('renders', c.id);
    if (!b) toast('This export is no longer in browser storage.', 'error');
    return b;
  };
  useEffect(
    () => () => {
      if (audio.current) {
        audio.current.pause();
        URL.revokeObjectURL(audio.current.src);
      }
    },
    [],
  );
  const toggle = async () => {
    if (!audio.current) {
      const b = await getBlob();
      if (!b) return;
      audio.current = new Audio(URL.createObjectURL(b));
      audio.current.onended = audio.current.onpause = () => setOn(false);
      audio.current.onplay = () => setOn(true);
    }
    const a = audio.current;
    if (!a.paused) return a.pause();
    // One thing plays at a time.
    player.transport('pause');
    document.dispatchEvent(new CustomEvent('creation-play', { detail: c.id }));
    a.volume = useStudio.getState().volume ** 2;
    await a.play();
  };
  useEffect(() => {
    const other = (e: Event) => (e as CustomEvent).detail !== c.id && audio.current?.pause();
    document.addEventListener('creation-play', other);
    const off = useStudio.subscribe((s, p) => {
      if (s.playing && !p.playing) audio.current?.pause();
    });
    return () => {
      document.removeEventListener('creation-play', other);
      off();
    };
  }, [c.id]);

  return (
    <li className={row}>
      <button type="button" className="btn size-10 shrink-0 rounded-full px-0" onClick={() => void toggle()} aria-label={`${on ? 'Pause' : 'Play'} ${c.fileName}`}>
        {on ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{c.fileName}</p>
        <p className="truncate text-xs text-ink-3">{c.summary.join(', ') || 'No effects'}</p>
      </div>
      <Outline data={c.outline} className="hidden h-8 w-40 shrink-0 text-accent-deep md:block" />
      <p className="readout w-full text-[11px] text-ink-3 sm:w-32 sm:text-right">
        {clock(c.duration)}, {bytes(c.size)}
        <br className="hidden sm:block" /> {when(c.createdAt)}
      </p>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          const b = await getBlob();
          if (b) saveBlob(b, c.fileName);
        }}
      >
        <Download size={16} /> Download
      </button>
      <DeleteButton label={c.fileName} onDelete={() => void deleteCreation(c.id)} />
    </li>
  );
}

function ProjectRow({ p }: { p: Project }) {
  const open = useStudio((s) => s.track?.project.id === p.id);
  return (
    <li className={row}>
      <Outline data={p.outline} className="h-8 w-28 shrink-0 text-accent-deep" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{p.title}</p>
        <p className="readout truncate text-[11px] text-ink-3">
          {clock(p.duration)}, {bytes(p.fileSize)}, {when(p.updatedAt)}
        </p>
      </div>
      <button type="button" className="btn" onClick={() => void openProject(p.id)}>
        {open ? 'Go to studio' : 'Open'}
      </button>
      <DeleteButton label={p.title} onDelete={() => void deleteProject(p.id)} />
    </li>
  );
}
