import assert from 'node:assert/strict';
import test from 'node:test';
import type { AmbientId } from '../src/ambient/catalog.ts';
import { renderAmbient } from '../src/ambient/synth.ts';
import { SR, db, rms, spectrum } from './util.ts';

export function checkAmbient(ids: readonly AmbientId[]) {
  for (const id of ids) {
    test(`ambient ${id}`, (t) => {
      const t0 = performance.now();
      const { L, R } = renderAmbient(id, SR);
      const ms = performance.now() - t0;
      let pk = 0;
      let same = 0;
      for (let i = 0; i < L.length; i++) {
        assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i]));
        pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
        if (L[i] === R[i]) same++;
      }
      const lvl = db(rms(L));
      assert.ok(lvl > -42 && lvl < -10, `level ${lvl}`);
      assert.ok(pk <= 0.71 && same < L.length / 2);
      // The loop seam is no rougher than the material around it.
      let typical = 0;
      for (let i = 1; i < 4000; i++) typical = Math.max(typical, Math.abs(L[i] - L[i - 1]));
      assert.ok(Math.abs(L[0] - L[L.length - 1]) <= typical * 1.6 + 0.002, 'seam');
      const s = spectrum(L, 200000);
      let num = 0;
      let den = 0;
      for (let k = 1; k < s.length; k++) {
        num += k * s[k] * s[k];
        den += s[k] * s[k];
      }
      t.diagnostic(`${(L.length / SR).toFixed(0)}s ${lvl.toFixed(1)} dBFS peak ${db(pk).toFixed(1)} centroid ${Math.round(((num / den) * SR) / 16384)} Hz, ${Math.round(ms)} ms`);
    });
  }
}
