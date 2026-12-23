/** In-place radix-2 complex FFT with precomputed tables. */
export class Fft {
  readonly n: number;
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly rev: Uint32Array;

  constructor(n: number) {
    this.n = n;
    this.cos = new Float64Array(n);
    this.sin = new Float64Array(n);
    let base = 0;
    for (let half = 4; half < n; half <<= 1) {
      for (let k = 0; k < half; k++) {
        this.cos[base + k] = Math.cos((Math.PI * k) / half);
        this.sin[base + k] = Math.sin((Math.PI * k) / half);
      }
      base += half;
    }
    this.rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.rev[i] = r;
    }
  }

  /** Forward transform. Swap re/im arguments for an unscaled inverse. */
  transform(re: Float64Array, im: Float64Array) {
    const { n, cos, sin, rev } = this;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const a = re[i];
        re[i] = re[j];
        re[j] = a;
        const b = im[i];
        im[i] = im[j];
        im[j] = b;
      }
    }
    // First two stages have trivial twiddles.
    for (let i = 0; i < n; i += 4) {
      const ar = re[i] + re[i + 1];
      const ai = im[i] + im[i + 1];
      const br = re[i] - re[i + 1];
      const bi = im[i] - im[i + 1];
      const cr = re[i + 2] + re[i + 3];
      const ci = im[i + 2] + im[i + 3];
      const dr = re[i + 2] - re[i + 3];
      const di = im[i + 2] - im[i + 3];
      re[i] = ar + cr;
      im[i] = ai + ci;
      re[i + 1] = br + di;
      im[i + 1] = bi - dr;
      re[i + 2] = ar - cr;
      im[i + 2] = ai - ci;
      re[i + 3] = br - di;
      im[i + 3] = bi + dr;
    }
    let base = 0;
    for (let half = 4; half < n; half <<= 1) {
      const size = half << 1;
      for (let i = 0; i < n; i += size) {
        for (let k = 0; k < half; k++) {
          const a = i + k;
          const b = a + half;
          const wr = cos[base + k];
          const wi = sin[base + k];
          const xr = re[b] * wr + im[b] * wi;
          const xi = im[b] * wr - re[b] * wi;
          re[b] = re[a] - xr;
          im[b] = im[a] - xi;
          re[a] += xr;
          im[a] += xi;
        }
      }
      base += half;
    }
  }
}
