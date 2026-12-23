export const PEAK_STEP = 256;

/** Largest absolute sample per 256-frame step, taken from the decoded track. */
export async function computePeaks(L: Float32Array, R: Float32Array): Promise<Float32Array> {
  const n = Math.ceil(L.length / PEAK_STEP);
  const out = new Float32Array(n);
  let t = performance.now();
  for (let i = 0; i < n; i++) {
    const a = i * PEAK_STEP;
    const b = Math.min(L.length, a + PEAK_STEP);
    let m = 0;
    for (let j = a; j < b; j++) {
      const l = L[j] < 0 ? -L[j] : L[j];
      const r = R[j] < 0 ? -R[j] : R[j];
      if (l > m) m = l;
      if (r > m) m = r;
    }
    out[i] = m;
    // Yield now and then so long tracks do not freeze the page.
    if ((i & 2047) === 0 && performance.now() - t > 14) {
      await new Promise((r) => setTimeout(r));
      t = performance.now();
    }
  }
  return out;
}

export function outline(peaks: Float32Array, n = 96): number[] {
  let top = 0;
  for (const p of peaks) if (p > top) top = p;
  return Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i * peaks.length) / n);
    const b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / n));
    let e = 0;
    for (let j = a; j < b; j++) e += (peaks[j] ?? 0) ** 2;
    return Math.round((Math.sqrt(e / (b - a)) / (top || 1)) * 100) / 100;
  });
}
