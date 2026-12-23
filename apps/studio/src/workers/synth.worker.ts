import type { AmbientId } from '../ambient/catalog.ts';
import { renderAmbient, renderDemo } from '../ambient/synth.ts';

onmessage = ({ data }: MessageEvent<{ id: AmbientId | 'demo'; sampleRate: number }>) => {
  const { L, R } = data.id === 'demo' ? renderDemo(data.sampleRate) : renderAmbient(data.id, data.sampleRate);
  postMessage({ id: data.id, L, R }, { transfer: [L.buffer, R.buffer] });
};
