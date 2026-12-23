import assert from 'node:assert/strict';
import test from 'node:test';
import { StudioEngine } from '../src/dsp/engine.ts';
import { NEUTRAL } from '../src/dsp/params.ts';
import { noise, run } from './run.ts';
import { SR, peakHz, rms, tone } from './util.ts';

test('ambient sound mixes with the track, honours volume, loop and bypass', () => {
  const s = new Float32Array(4 * SR);
  const amb = tone(3000, 0.5, 0.5);
  const st = { volume: 1, loop: true, inMix: true, audition: false };
  const go = (o: Partial<typeof st>, f?: (e: StudioEngine) => void) =>
    run(s, s, {}, 3, (e) => {
      e.setAmbientData('x', amb, amb);
      e.setAmbientState('x', { ...st, ...o });
      f?.(e);
    }).L;
  assert.ok(rms(go({}), 2 * SR) > 0.2);
  assert.ok(rms(go({ loop: false }), 2 * SR) < 1e-6, 'one-shot ends');
  assert.ok(rms(go({ volume: 0.5 }), 2 * SR) < 0.3 * rms(go({}), 2 * SR));
  assert.ok(rms(go({ inMix: false })) < 1e-6);
  assert.ok(rms(go({}, (e) => e.setBypass(true)), 2 * SR) < 1e-4, 'original has no ambience');
});

test('bypass returns the original, at the same place in the song', () => {
  const x = tone(1000, 6);
  const { e } = run(x, x, { speed: 0.7, pitchFactor: 0.7, reverbMix: 0.4, reverbIntensity: 1, crush: 0.5 }, 1);
  const pos = e.position;
  e.setBypass(true);
  const a = new Float32Array(SR - (SR % 128));
  e.process(a, a.slice(), a.length);
  assert.ok(Math.abs(e.position - pos - a.length) < 600);
  assert.ok(Math.abs(peakHz(a, 20000) - 1000) < 0.5);
  e.setBypass(false);
  e.process(a, a.slice(), a.length);
  assert.ok(Math.abs(peakHz(a, 20000) - 700) < 1);
});

test('output never exceeds the ceiling, even when pushed hard', () => {
  const x = noise(3, 0.95);
  const { L, R } = run(x, x, { bass: 12, eq0: 12, reverbIntensity: 1, reverbMix: 0.5, reverbDecay: 10, output: 12 }, 2.5);
  let p = 0;
  for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
  assert.ok(p <= 0.9665, `peak ${p}`);
});

test('dragging every control while playing never clicks or blows up', () => {
  const x = tone(300, 8, 0.3);
  const e = new StudioEngine(SR);
  e.setTrack(x, x);
  e.setParams({ ...NEUTRAL });
  e.play();
  const a = new Float32Array(128);
  const b = new Float32Array(128);
  let prev = 0;
  let jump = 0;
  for (let i = 0; i < 2000; i++) {
    const t = i / 2000;
    if (i % 6 === 0)
      e.setParams({
        ...NEUTRAL,
        speed: 1 - 0.5 * t,
        pitchFactor: i > 1000 ? 1 : 1 - 0.5 * t,
        reverbMix: t * 0.5,
        reverbIntensity: 1,
        reverbDecay: 1 + 9 * t,
        reverbSize: t,
        bass: 6 * t,
        lowpass: 20000 - 15000 * t,
        echoMix: t * 0.4,
        echoTime: 0.2 + 0.6 * t,
      });
    if (i % 400 === 399) e.seek(((i * 97) % 300) * 1000);
    e.process(a, b, 128);
    for (const v of a) {
      assert.ok(Number.isFinite(v));
      jump = Math.max(jump, Math.abs(v - prev));
      prev = v;
    }
  }
  // A 300 Hz tone at this level moves under 0.03 per sample; a click is far more.
  assert.ok(jump < 0.09, `largest step ${jump.toFixed(3)}`);
});
