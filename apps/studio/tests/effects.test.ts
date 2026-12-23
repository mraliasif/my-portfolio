import assert from 'node:assert/strict';
import test from 'node:test';
import type { EngineParams } from '../src/dsp/params.ts';
import { svfCoefs, svfMagnitudeDb } from '../src/dsp/svf.ts';
import { noise, run } from './run.ts';
import { SR, band, db, peakHz, rms, spectrum, tone } from './util.ts';

const N = noise(3);
const flat = run(N, noise(3, 0.2, 9), {}, 2.5).L;
const shift = (p: Partial<EngineParams>, lo: number, hi: number) =>
  band(run(N, noise(3, 0.2, 9), p, 2.5).L, 50000, lo, hi) - band(flat, 50000, lo, hi);

test('tone controls move the right frequencies', () => {
  assert.ok(Math.abs(shift({ bass: 9 }, 30, 70) - 9) < 1.2);
  assert.ok(Math.abs(shift({ treble: -9 }, 12000, 18000) + 9) < 1.2);
  assert.ok(Math.abs(shift({ eq2: 8 }, 900, 1100) - 8) < 0.8);
  assert.ok(shift({ lowpass: 2000 }, 8000, 12000) < -20);
  assert.ok(shift({ highpass: 500 }, 40, 100) < -20);
});

test('drawn EQ curve matches the audio', () => {
  const c = svfCoefs('bell', 1000, 0.9, 8, SR);
  assert.ok(Math.abs(svfMagnitudeDb(c, 1000, SR) - 8) < 0.01);
  assert.ok(Math.abs(svfMagnitudeDb(svfCoefs('lowshelf', 110, 0.75, 9, SR), 20, SR) - 9) < 0.5);
  assert.ok(Math.abs(svfMagnitudeDb(svfCoefs('highshelf', 6500, 0.7, -6, SR), 20000, SR) + 6) < 0.5);
  assert.ok(Math.abs(svfMagnitudeDb(svfCoefs('lowpass', 2000, Math.SQRT1_2, 0, SR), 2000, SR) + 3.01) < 0.05);
});

test('stereo width: 0 is mono, 2 widens', () => {
  const a = tone(500, 2, 0.3);
  const b = tone(900, 2, 0.3);
  const mono = run(a, b, { width: 0 }, 1.5);
  let d = 0;
  for (let i = 10000; i < 60000; i++) d = Math.max(d, Math.abs(mono.L[i] - mono.R[i]));
  assert.ok(d < 1e-4);
  const side = (r: { L: Float32Array; R: Float32Array }) =>
    rms(r.L.map((v, i) => v - r.R[i])) / rms(r.L.map((v, i) => v + r.R[i]));
  assert.ok(side(run(a, b, { width: 2 }, 1.5)) > 1.8 * side(run(a, b, {}, 1.5)));
});

test('echo repeats at the set time', () => {
  const x = new Float32Array(3 * SR);
  x.set(noise(0.02, 0.6));
  const { L } = run(x, x, { echoTime: 0.5, echoFeedback: 0.5, echoMix: 0.8 }, 2);
  const at = (t: number) => db(rms(L, t * SR, (t + 0.03) * SR));
  assert.ok(at(0.5) > at(0.4) + 40 && at(1.0) > at(0.9) + 30 && at(0.5) > at(1.0));
});

for (const [key, lo, hi] of [
  ['crackle', 1000, 8000],
  ['vinylNoise', 30, 6000],
  ['hiss', 4000, 15000],
  ['roomNoise', 60, 600],
] as const) {
  test(`${key} is audible, scales with its slider and stops with the track`, () => {
    const s = new Float32Array(4 * SR);
    const lvl = (v: number) => band(run(s, s, { [key]: v }, 3).L, 80000, lo, hi);
    const hi1 = lvl(1);
    assert.ok(hi1 > -65, `level ${hi1}`);
    assert.ok(hi1 > lvl(0.3) + 3);
    const { e } = run(s, s, { [key]: 1 }, 1);
    e.pause();
    const a = new Float32Array(SR - (SR % 128));
    e.process(a, a.slice(), a.length);
    assert.ok(rms(a, a.length - 4096) < 1e-5);
  });
}

test('drive, crush, compression, muffle and wow each change the sound', () => {
  const x = tone(440, 3, 0.4);
  const clean = spectrum(run(x, x, {}, 2.5).L, 60000);
  const harm = (p: Partial<EngineParams>) => {
    const s = spectrum(run(x, x, p, 2.5).L, 60000);
    let e = 0;
    for (let k = 200; k < s.length; k++) e += s[k] ** 2;
    return 10 * Math.log10(e + 1e-20);
  };
  let c = 0;
  for (let k = 200; k < clean.length; k++) c += clean[k] ** 2;
  const base = 10 * Math.log10(c + 1e-20);
  for (const k of ['saturation', 'grit', 'distortion', 'crush', 'warmth'] as const)
    assert.ok(harm({ [k]: 0.6 }) > base + 25, `${k} ${harm({ [k]: 0.6 })} vs ${base}`);
  assert.ok(shift({ muffle: 0.7 }, 8000, 14000) < -20);
  assert.ok(shift({ softHighs: 0.8 }, 9000, 15000) < -10);
  // Compression narrows the gap between loud and quiet.
  const loud = tone(300, 3, 0.8);
  const soft = tone(300, 3, 0.08);
  const gap = (v: number) =>
    db(rms(run(loud, loud, { compression: v }, 2.5).L, 60000)) - db(rms(run(soft, soft, { compression: v }, 2.5).L, 60000));
  assert.ok(gap(1) < gap(0) - 6);
  const w = run(x, x, { wow: 1 }, 2.5).L;
  const f = [20000, 40000, 60000, 80000].map((a) => peakHz(w, a));
  assert.ok(Math.max(...f) - Math.min(...f) > 1);
});

