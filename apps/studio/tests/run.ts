import { StudioEngine } from '../src/dsp/engine.ts';
import { NEUTRAL, type EngineParams } from '../src/dsp/params.ts';
import { SR } from './util.ts';

/** Play a track through the engine and collect the output. */
export function run(L: Float32Array, R: Float32Array, p: Partial<EngineParams>, secs: number, setup?: (e: StudioEngine) => void) {
  const e = new StudioEngine(SR);
  e.setTrack(L, R);
  e.setParams({ ...NEUTRAL, ...p });
  setup?.(e);
  e.play();
  const n = Math.floor((secs * SR) / 128) * 128;
  const oL = new Float32Array(n);
  const oR = new Float32Array(n);
  for (let o = 0; o < n; o += 128) e.process(oL.subarray(o, o + 128), oR.subarray(o, o + 128), 128);
  return { L: oL, R: oR, e };
}
export const noise = (secs: number, amp = 0.2, seed = 1) => {
  let s = seed;
  return Float32Array.from({ length: secs * SR }, () => {
    s = (Math.imul(s, 1103515245) + 12345) | 0;
    return (amp * s) / 2147483648;
  });
};
