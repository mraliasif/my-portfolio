import { Fft } from '../src/dsp/fft.ts';
export const SR = 44100;
export const tone = (f: number, secs: number, amp = 0.5) =>
  Float32Array.from({ length: Math.round(secs * SR) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / SR));
export const rms = (x: Float32Array, a = 0, b = x.length) => {
  let e = 0;
  for (let i = a; i < b; i++) e += x[i] * x[i];
  return Math.sqrt(e / Math.max(1, b - a));
};
export const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-12));
const N = 16384;
const fft = new Fft(N);
export function spectrum(x: Float32Array, at: number): Float64Array {
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  fft.transform(re, im);
  return Float64Array.from({ length: N / 2 }, (_, k) => Math.hypot(re[k], im[k]) / (N / 4));
}
export function peakHz(x: Float32Array, at: number): number {
  const s = spectrum(x, at);
  let k = 2;
  for (let i = 2; i < s.length - 1; i++) if (s[i] > s[k]) k = i;
  const [a, b, c] = [s[k - 1], s[k], s[k + 1]].map((v) => Math.log(v + 1e-15));
  return ((k + (0.5 * (a - c)) / (a - 2 * b + c)) * SR) / N;
}
/** Energy between two frequencies, in dB. */
export function band(x: Float32Array, at: number, lo: number, hi: number): number {
  const s = spectrum(x, at);
  let e = 0;
  for (let k = Math.ceil((lo * N) / SR); k < (hi * N) / SR; k++) e += s[k] * s[k];
  return 10 * Math.log10(e + 1e-20);
}
