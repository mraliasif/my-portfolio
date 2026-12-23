import assert from 'node:assert/strict';
import test from 'node:test';
import { noise, run } from './run.ts';
import { SR, band, db, peakHz, rms, tone } from './util.ts';

test('neutral settings pass the track through untouched', () => {
  const x = tone(1000, 2, 0.5);
  const { L } = run(x, x, {}, 1.5);
  let err = 0;
  // 95-sample limiter look-ahead is the only delay.
  for (let i = 2000; i < 60000; i++) err = Math.max(err, Math.abs(L[i] - x[i - 95]));
  assert.ok(err < 0.001, `max error ${err}`);
});

test('tape-style slowing lowers pitch and lengthens the track', () => {
  const x = tone(1000, 2);
  const { L, e } = run(x, x, { speed: 0.8, pitchFactor: 0.8 }, 2.3);
  assert.ok(Math.abs(peakHz(L, 20000) - 800) < 0.5);
  assert.ok(e.playing, 'still playing at 2.3 s; the 2 s track lasts 2.5 s');
  const { e: e2 } = run(x, x, { speed: 0.8, pitchFactor: 0.8 }, 2.6);
  assert.ok(e2.ended);
});

for (const speed of [0.5, 0.75, 0.9]) {
  test(`preserve pitch at ${speed}x keeps pitch and purity`, () => {
    const x = tone(1000, 4);
    const { L, e } = run(x, x, { speed, pitchFactor: 1 }, 3);
    assert.ok(Math.abs(peakHz(L, 40000) - 1000) < 0.5, `${peakHz(L, 40000)}`);
    assert.ok(Math.abs(e.position / SR - 3 * speed) < 0.03, `position ${e.position / SR}`);
    assert.ok(Math.abs(db(rms(L, 30000, 100000)) - db(rms(x))) < 0.3, 'level kept');
    const spur = band(L, 40000, 100, 900) - band(L, 40000, 980, 1020);
    assert.ok(spur < -55, `spurs ${spur.toFixed(1)} dB`);
  });
}

test('pitch moves on its own while speed stays put', () => {
  const x = tone(1000, 4);
  const { L, e } = run(x, x, { speed: 1, pitchFactor: 2 ** (-5 / 12) }, 3);
  assert.ok(Math.abs(peakHz(L, 40000) - 1000 * 2 ** (-5 / 12)) < 0.6);
  assert.ok(Math.abs(e.position / SR - 3) < 0.03);
});

test('time-stretch keeps the stereo image', () => {
  const L0 = tone(700, 4, 0.5);
  const R0 = tone(700, 4, 0.125);
  const { L, R } = run(L0, R0, { speed: 0.7, pitchFactor: 1 }, 3);
  assert.ok(Math.abs(db(rms(L, 30000)) - db(rms(R, 30000)) - 12.04) < 0.2);
});

test('time-stretch keeps hits sharp', () => {
  const x = new Float32Array(4 * SR);
  for (let h = 0; h < 7; h++)
    for (let i = 0; i < 2000; i++) x[(h * 0.5 + 0.25) * SR + i] = Math.sin(i * 0.4 + i * i * 0.0007) * Math.exp(-i / 300) * 0.7;
  const { L } = run(x, x, { speed: 0.75, pitchFactor: 1 }, 4);
  // Energy within 30 ms of each expected hit versus everything else.
  let near = 0;
  let all = 0;
  for (let i = 0; i < L.length; i++) {
    const t = i / SR;
    const k = (t - 0.25 / 0.75) / (0.5 / 0.75);
    const d = (k - Math.round(k)) * (0.5 / 0.75);
    const e = L[i] ** 2;
    all += e;
    if (d > -0.02 && d < 0.04) near += e;
  }
  assert.ok(near / all > 0.8, `concentration ${(near / all).toFixed(2)}`);
});

test('reverb adds a tail that follows the decay control', () => {
  const x = new Float32Array(4 * SR);
  x.set(noise(0.1, 0.5));
  const wet = { reverbIntensity: 1, reverbMix: 0.5 };
  const tail = (d: number) => {
    const { L } = run(x, x, { ...wet, reverbDecay: d }, 3.5);
    return [0.5, 1.5, 2.5].map((t) => db(rms(L, t * SR, (t + 0.3) * SR)));
  };
  const dry = run(x, x, {}, 3.5).L;
  assert.ok(db(rms(dry, SR)) < -120);
  const short = tail(1);
  const long = tail(6);
  assert.ok(long[0] > -50 && long[2] > short[2] + 25, `${short.map(Math.round)} vs ${long.map(Math.round)}`);
  const slope = long[0] - long[2];
  assert.ok(Math.abs(slope - 20) < 8, `RT60 6 s should fall about 20 dB in 2 s, fell ${slope.toFixed(1)}`);
});

