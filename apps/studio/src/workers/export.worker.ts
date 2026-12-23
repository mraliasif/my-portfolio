import { createMp3Encoder } from 'wasm-media-encoders';
import { renderBlocks, type RenderJob } from '../audio/render.ts';
import { id3, pcm, wavHeader } from '../audio/wav.ts';

export interface ExportRequest {
  job: RenderJob;
  format: 'wav' | 'mp3';
  quality: 'standard' | 'high';
  title: string;
}

export type ExportReply =
  | { type: 'progress'; value: number; stage: 'render' | 'tail' | 'finish' }
  | { type: 'done'; blob: Blob; duration: number; outline: number[] }
  | { type: 'error'; message: string };

const send = (m: ExportReply) => postMessage(m);

onmessage = async ({ data }: MessageEvent<ExportRequest>) => {
  try {
    const { job, format, quality, title } = data;
    const bits = quality === 'high' ? 24 : 16;
    const enc = format === 'mp3' ? await createMp3Encoder() : null;
    enc?.configure({ sampleRate: job.sampleRate as 44100, channels: 2, bitrate: quality === 'high' ? 320 : 192 });

    // Fold encoded audio into Blobs as it is made: the browser can move those
    // to disk, so an hour-long export does not have to fit in memory.
    let parts: BlobPart[] = [];
    let pending = 0;
    let bytes = 0;
    const blobs: Blob[] = [];
    const push = (b: Uint8Array<ArrayBuffer>) => {
      parts.push(b);
      pending += b.length;
      bytes += b.length;
      if (pending > 8 << 20) {
        blobs.push(new Blob(parts));
        parts = [];
        pending = 0;
      }
    };

    const peaks: number[] = [];
    let frames = 0;
    let last = 0;
    for (const { L, R, done } of renderBlocks(job)) {
      frames += L.length;
      let pk = 0;
      for (let i = 0; i < L.length; i += 3) pk = Math.max(pk, Math.abs(L[i]));
      peaks.push(pk);
      push(enc ? enc.encode([L, R]).slice() : pcm(L, R, bits));
      const now = performance.now();
      if (now - last > 80) {
        last = now;
        send({ type: 'progress', value: done, stage: done >= 1 ? 'tail' : 'render' });
      }
    }
    send({ type: 'progress', value: 1, stage: 'finish' });
    if (enc) push(enc.finalize().slice());
    blobs.push(new Blob(parts));
    const head = enc ? id3(title) : wavHeader(bytes, job.sampleRate, bits);
    const blob = new Blob([head, ...blobs], { type: enc ? 'audio/mpeg' : 'audio/wav' });

    const outline = Array.from({ length: 96 }, (_, i) => {
      const a = Math.floor((i * peaks.length) / 96);
      const b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / 96));
      return Math.round(Math.max(...peaks.slice(a, b)) * 100) / 100 || 0;
    });
    send({ type: 'done', blob, duration: frames / job.sampleRate, outline });
  } catch (e) {
    send({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
