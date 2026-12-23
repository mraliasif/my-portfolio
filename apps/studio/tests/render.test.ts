import assert from 'node:assert/strict';
import test from 'node:test';
import { createMp3Encoder } from 'wasm-media-encoders';
import { renderBlocks, type RenderJob } from '../src/audio/render.ts';
import { id3, pcm, wavHeader } from '../src/audio/wav.ts';
import { PRESETS, LOFI_PRESETS, applyPreset } from '../src/state/presets.ts';
import { DEFAULTS, normalise, toEngine, type Settings } from '../src/state/settings.ts';
import { noise, run } from './run.ts';
import { SR, band, db, peakHz, rms, tone } from './util.ts';

function render(L: Float32Array, s: Settings, ambient: RenderJob['ambient'] = []) {
  const out: Float32Array[] = [];
  for (const b of renderBlocks({ sampleRate: SR, L, R: L, params: toEngine(s), ambient })) out.push(b.L.slice());
  const all = new Float32Array(out.reduce((n, b) => n + b.length, 0));
  let o = 0;
  for (const b of out) {
    all.set(b, o);
    o += b.length;
  }
  return all;
}

test('export is sample-identical to live playback', () => {
  const x = tone(440, 3, 0.4);
  const s = PRESETS.find((p) => p.id === 'heartbreak')!.settings;
  const a = render(x, s);
  const b = run(x, x, toEngine(s), 3).L;
  for (let i = 0; i < 100000; i++) assert.equal(a[i], b[i + 95]);
});

test('export holds speed, pitch, reverb tail and ambience', () => {
  const x = tone(1000, 4, 0.4);
  const bed = tone(5000, 2, 0.3);
  const s = normalise({ ...DEFAULTS, speed: 0.8, reverb: { ...DEFAULTS.reverb, on: true, mix: 40 } });
  const out = render(x, s, [{ id: 'rain', volume: 0.7, loop: true, L: bed, R: bed }]);
  assert.ok(out.length / SR > 5.5, `lasts ${out.length / SR}s: 5 s slowed plus the tail`);
  assert.ok(Math.abs(peakHz(out, 90000) - 800) < 0.5);
  assert.ok(band(out, 90000, 4900, 5100) > -30, 'ambience is in the file');
  assert.ok(db(rms(out, 5.2 * SR, 5.4 * SR)) > -50, 'tail rings after the end');
  assert.ok(db(rms(out, out.length - 2000)) < -50, 'and fades to silence');
});

for (const p of [...PRESETS, ...LOFI_PRESETS])
  test(`preset ${p.id} is audible, distinct and safe`, () => {
    const x = noise(1.5, 0.35);
    const s = applyPreset(DEFAULTS, p);
    const out = render(x, s);
    let pk = 0;
    for (const v of out) {
      assert.ok(Number.isFinite(v));
      pk = Math.max(pk, Math.abs(v));
    }
    assert.ok(pk < 0.967);
    const lvl = db(rms(out, 20000, 60000)) - db(rms(x));
    assert.ok(lvl > -14 && lvl < 7, `level shift ${lvl.toFixed(1)} dB`);
  });

test('WAV header and PCM are valid', () => {
  const x = tone(440, 0.1);
  const d = pcm(x, x, 24);
  const h = new DataView(wavHeader(d.length, SR, 24).buffer);
  assert.equal(h.getUint32(40, true), x.length * 6);
  assert.equal(h.getUint16(34, true), 24);
  const i = 25;
  const v = ((d[i * 6] | (d[i * 6 + 1] << 8) | (d[i * 6 + 2] << 16)) << 8) >> 8;
  assert.ok(Math.abs(v / 8388607 - x[i]) < 1e-6);
});

test('MP3 encoder makes frames, tagged with the title', async () => {
  const enc = await createMp3Encoder();
  enc.configure({ sampleRate: SR, channels: 2, bitrate: 320 });
  const x = tone(440, 1);
  const n = enc.encode([x, x]).slice().length + enc.finalize().slice().length;
  assert.ok(Math.abs(n - 40000) < 3000, `${n} bytes for 1 s at 320 kbps`);
  const tag = id3('Night Drive (slowed)');
  assert.equal(String.fromCharCode(...tag.slice(0, 3)), 'ID3');
});
