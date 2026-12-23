import { FolderOpen, LoaderCircle, Music } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadDemo, loadFile, useStudio } from '../state/store.ts';
import { cx } from './controls.tsx';
import { Reels } from './Reels.tsx';

export const ACCEPT = 'audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.oga,.opus,.webm,.mp4';

/** Accept a drop anywhere on the page, not just on the box. */
export function useWindowDrop() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => {
      if (!has(e)) return;
      depth++;
      setOver(true);
    };
    const leave = (e: DragEvent) => {
      if (has(e) && --depth <= 0) setOver(false);
    };
    const move = (e: DragEvent) => has(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      const f = e.dataTransfer?.files[0];
      if (f) void loadFile(f);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', move);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', move);
      window.removeEventListener('drop', drop);
    };
  }, []);
  return over;
}

export function BrowseButton({ className, title, children }: { className?: string; title?: string; children: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const busy = useStudio((s) => !!s.loading);
  return (
    <>
      <button type="button" className={className} title={title} disabled={busy} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        aria-label="Choose an audio file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void loadFile(f);
        }}
      />
    </>
  );
}

export function Dropzone() {
  const loading = useStudio((s) => s.loading);
  const error = useStudio((s) => s.loadError);
  return (
    <div
      className={cx(
        'card relative grid place-items-center overflow-hidden px-6 py-10 text-center sm:py-14',
        'border-dashed !border-white/15',
      )}
    >
      <Reels idle className="mb-7 h-20 sm:h-24" />
      {loading ? (
        <div className="grid min-h-[124px] place-items-center content-center gap-3" role="status">
          <LoaderCircle className="animate-spin text-violet" />
          <p className="text-mist-50">{loading}</p>
        </div>
      ) : (
        <div className="grid min-h-[124px] justify-items-center">
          <h2 className="text-lg font-semibold text-mist-50">Drop a song here</h2>
          <p className="mt-1 text-mist-400">MP3, WAV, M4A, FLAC, OGG or Opus, up to 500 MB</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <BrowseButton className="btn btn-primary h-10 px-5">
              <FolderOpen size={17} /> Browse files
            </BrowseButton>
            <button type="button" className="btn h-10 px-4" onClick={() => void loadDemo()}>
              <Music size={17} /> Try the demo track
            </button>
          </div>
        </div>
      )}
      {error && !loading && (
        <p role="alert" className="mt-5 max-w-lg rounded-xl bg-rose/10 px-4 py-2.5 text-[13px] text-rose">
          {error}
        </p>
      )}
    </div>
  );
}
