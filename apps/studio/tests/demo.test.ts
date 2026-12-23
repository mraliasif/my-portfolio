import assert from 'node:assert/strict';
import test from 'node:test';
import { renderDemo } from '../src/ambient/synth.ts';
import { SR, db, rms } from './util.ts';

test('demo track', (t) => {
  const { L } = renderDemo(SR);
  assert.ok(db(rms(L)) > -28);
  t.diagnostic(`${(L.length / SR).toFixed(1)}s ${db(rms(L)).toFixed(1)} dBFS`);
});
