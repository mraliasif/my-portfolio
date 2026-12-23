import { CircleCheck, Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SAMPLE_RATE } from '../audio/player.ts';
import { activeEffects } from '../state/settings.ts';
import {
  ambientName, cancelExport, clearExport, closeExport, safeName, saveBlob, startExport, suggestedName, useStudio,
} from '../state/store.ts';
import { cx } from './controls.tsx';
import { bytes, clock } from './format.ts';

const RATE = { wav: { standard: 176400, high: 264600 }, mp3: { standard: 24000, high: 40000 } };
const DETAIL = {
  wav: { standard: '16-bit, CD quality', high: '24-bit, for further editing' },
  mp3: { standard: '192 kbps', high: '320 kbps' },
};

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { id: T; label: string; detail: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-mist-400">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <label
            key={o.id}
            className={cx(
              'cursor-pointer rounded-xl border px-3.5 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-violet',
              value === o.id ? 'border-violet/60 bg-violet/12' : 'border-white/8 bg-ink-800/60 hover:border-white/20',
            )}
          >
            <input type="radio" name={legend} className="sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
            <span className="block text-sm font-medium text-mist-50">{o.label}</span>
            <span className="block text-xs text-mist-400">{o.detail}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ExportDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const open = useStudio((s) => s.exportOpen);
  const x = useStudio((s) => s.exporting);
  const track = useStudio((s) => s.track);
  const settings = useStudio((s) => s.settings);
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'wav' | 'mp3'>('mp3');
  const [quality, setQuality] = useState<'standard' | 'high'>('high');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      const s = useStudio.getState();
      if (s.exporting.status === 'idle') setName(suggestedName(s));
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  if (!track) return null;
  const seconds = track.frames / SAMPLE_RATE / settings.speed;
  const effects = activeEffects(settings, ambientName);
  const file = `${safeName(name)}.${x.result?.format ?? format}`;
  const busy = x.status === 'preparing' || x.status === 'rendering';
  const elapsed = (performance.now() - x.startedAt) / 1000;
  const left = x.progress > 0.06 && elapsed > 1.5 ? (elapsed / x.progress) * (1 - x.progress) : null;

  return (
    <dialog
      ref={ref}
      onClose={closeExport}
      onClick={(e) => e.target === ref.current && closeExport()}
      aria-labelledby="export-title"
      className="card m-auto w-[min(480px,calc(100vw-24px))] bg-ink-850 p-0 text-mist-200 shadow-2xl shadow-black/60"
    >
      <div className="grid gap-5 p-6">
        <header className="flex items-center justify-between">
          <h2 id="export-title" className="text-lg font-semibold text-mist-50">
            {x.status === 'done' ? 'Your track is ready' : 'Export track'}
          </h2>
          <button type="button" className="icon-btn -mr-2" onClick={closeExport} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div>
          <label htmlFor="export-name" className="mb-1.5 block text-[13px] text-mist-400">
            File name
          </label>
          <div className="flex items-center rounded-xl border border-white/10 bg-ink-950 focus-within:border-violet">
            <input
              id="export-name"
              className="h-11 min-w-0 flex-1 bg-transparent px-3.5 text-mist-50 outline-none"
              value={name}
              maxLength={140}
              disabled={busy}
              spellCheck={false}
              onChange={(e) => setName(e.target.value)}
            />
            <span className="readout pr-3.5 text-xs text-mist-400">.{x.result?.format ?? format}</span>
          </div>
        </div>

        {(x.status === 'idle' || x.status === 'error') && (
          <>
            <Choice
              legend="Format"
              value={format}
              onChange={setFormat}
              options={[
                { id: 'mp3', label: 'MP3', detail: 'Small, plays anywhere' },
                { id: 'wav', label: 'WAV', detail: 'Uncompressed' },
              ]}
            />
            <Choice
              legend="Quality"
              value={quality}
              onChange={setQuality}
              options={[
                { id: 'standard', label: 'Standard', detail: DETAIL[format].standard },
                { id: 'high', label: 'High', detail: DETAIL[format].high },
              ]}
            />
            <div>
              <p className="mb-1.5 text-[13px] text-mist-400">Included in the file</p>
              {effects.length ? (
                <ul className="flex flex-wrap gap-1.5">
                  {effects.map((e) => (
                    <li key={e.label} className="rounded-full bg-ink-800 px-2.5 py-1 text-xs text-mist-200">
                      {e.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px]">No effects are on, so this will match the original.</p>
              )}
            </div>
            {x.status === 'error' && (
              <p role="alert" className="rounded-xl bg-rose/10 px-3.5 py-2.5 text-[13px] text-rose">
                Export stopped. {x.message} Your edit is safe; try again.
              </p>
            )}
            <div className="flex items-center justify-between gap-4">
              <p className="readout text-xs text-mist-400">
                {clock(seconds)}, about {bytes(seconds * RATE[format][quality])}
              </p>
              <button type="button" className="btn btn-primary h-11 px-6" onClick={() => void startExport(format, quality, safeName(name))}>
                Export
              </button>
            </div>
          </>
        )}

        {busy && (
          <div role="status">
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-mist-50">{x.message}</p>
              <p className="readout text-sm text-mist-50">{Math.round(x.progress * 100)}%</p>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-950">
              <div
                className="h-full rounded-full bg-linear-to-r from-dusk to-violet transition-[width] duration-150"
                style={{ width: `${x.progress * 100}%` }}
              />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <p className="text-[13px] text-mist-400">
                {left !== null ? `About ${Math.max(1, Math.round(left))} s left. ` : ''}You can close this and keep listening.
              </p>
              <button type="button" className="btn" onClick={cancelExport}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {x.status === 'done' && x.result && (
          <>
            <div className="flex items-center gap-3 rounded-xl bg-ink-900 px-4 py-3">
              <CircleCheck size={20} className="shrink-0 text-violet" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm text-mist-50">{file}</p>
                <p className="readout text-[11px] text-mist-400">
                  {clock(x.result.duration)}, {bytes(x.result.blob.size)}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button type="button" className="btn h-11" onClick={clearExport}>
                Export another version
              </button>
              <button type="button" className="btn btn-primary h-11 px-6" onClick={() => saveBlob(x.result!.blob, file)}>
                <Download size={17} /> Download
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
