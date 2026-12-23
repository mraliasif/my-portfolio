/** Offline rendering. Pure, so it runs in the export worker and in tests. */
import { StudioEngine } from '../dsp/engine.ts';
import type { EngineParams } from '../dsp/params.ts';

export interface RenderJob {
  sampleRate: number;
  L: Float32Array;
  R: Float32Array;
  params: EngineParams;
  ambient: { id: string; volume: number; loop: boolean; L: Float32Array; R: Float32Array }[];
}

const CHUNK = 1152 * 8;
const LATENCY = 95;

/** Length of the slowed track, before the reverb tail. */
export const bodyFrames = (job: Pick<RenderJob, 'L' | 'params'>) => Math.ceil(job.L.length / job.params.speed);

/**
 * Yields blocks of finished audio. Only one block exists at a time, so memory
 * stays flat however long the track is.
 */
export function* renderBlocks(job: RenderJob): Generator<{ L: Float32Array; R: Float32Array; done: number }> {
  const { sampleRate: sr } = job;
  const e = new StudioEngine(sr);
  e.setTrack(job.L, job.R);
  for (const a of job.ambient) {
    e.setAmbientData(a.id, a.L, a.R);
    e.setAmbientState(a.id, { volume: a.volume, loop: a.loop, inMix: true, audition: false });
  }
  e.setParams(job.params);
  e.play();

  const body = bodyFrames(job);
  const maxTail = Math.round((Math.max(4, job.params.reverbMix > 0 ? job.params.reverbDecay * 1.3 : 0) + 2) * sr);
  const L = new Float32Array(CHUNK);
  const R = new Float32Array(CHUNK);
  let made = 0;
  let tail = 0;
  let skip = LATENCY;
  for (;;) {
    e.process(L, R, CHUNK);
    let l = L;
    let r = R;
    if (skip) {
      l = L.subarray(skip);
      r = R.subarray(skip);
      skip = 0;
    }
    made += l.length;
    if (e.ended) {
      tail += CHUNK;
      let pk = 0;
      for (let i = 0; i < CHUNK; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
      const last = pk < 0.0004 || tail >= maxTail;
      if (tail >= maxTail - CHUNK * 20) {
        // Hard stop reached while still ringing: fade the final stretch.
        const g0 = Math.max(0, (maxTail - tail + CHUNK) / (CHUNK * 21));
        const g1 = Math.max(0, (maxTail - tail) / (CHUNK * 21));
        for (let i = 0; i < l.length; i++) {
          const g = g0 + ((g1 - g0) * i) / l.length;
          l[i] *= g;
          r[i] *= g;
        }
      }
      yield { L: l, R: r, done: 1 };
      if (last) return;
    } else yield { L: l, R: r, done: Math.min(1, made / body) };
  }
}
