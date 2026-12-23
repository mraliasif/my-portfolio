/**
 * Stereo state-variable filter (Andrew Simper's trapezoidal form).
 * Stays stable while its cutoff and gain are being dragged, which ordinary
 * direct-form biquads do not.
 */
export type SvfType = 'lowpass' | 'highpass' | 'bandpass' | 'bell' | 'lowshelf' | 'highshelf';

export interface SvfCoefs {
  g: number;
  k: number;
  m0: number;
  m1: number;
  m2: number;
}

export function svfCoefs(
  type: SvfType,
  freq: number,
  q: number,
  gainDb: number,
  sampleRate: number,
): SvfCoefs {
  const f = Math.min(Math.max(freq, 5), sampleRate * 0.49);
  let g = Math.tan((Math.PI * f) / sampleRate);
  let k = 1 / q;
  const A = Math.pow(10, gainDb / 40);
  switch (type) {
    case 'lowpass':
      return { g, k, m0: 0, m1: 0, m2: 1 };
    case 'highpass':
      return { g, k, m0: 1, m1: -k, m2: -1 };
    case 'bandpass':
      return { g, k, m0: 0, m1: k, m2: 0 };
    case 'bell':
      k = 1 / (q * A);
      return { g, k, m0: 1, m1: k * (A * A - 1), m2: 0 };
    case 'lowshelf':
      g /= Math.sqrt(A);
      return { g, k, m0: 1, m1: k * (A - 1), m2: A * A - 1 };
    case 'highshelf':
      g *= Math.sqrt(A);
      return { g, k, m0: A * A, m1: k * (1 - A) * A, m2: 1 - A * A };
  }
}

/** Magnitude response in dB, used to draw the EQ curve from the real coefficients. */
export function svfMagnitudeDb(c: SvfCoefs, freq: number, sampleRate: number): number {
  const w = Math.tan((Math.PI * Math.min(freq, sampleRate * 0.499)) / sampleRate) / c.g;
  // s = jw: denominator = 1 - w^2 + jkw; band = s, low = 1
  const dr = 1 - w * w;
  const di = c.k * w;
  const nr = c.m0 * dr + c.m2;
  const ni = c.m0 * di + c.m1 * w;
  return 10 * Math.log10(Math.max(1e-12, (nr * nr + ni * ni) / (dr * dr + di * di)));
}

export class Svf {
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private m0 = 1;
  private m1 = 0;
  private m2 = 0;
  private l1 = 0;
  private l2 = 0;
  private r1 = 0;
  private r2 = 0;
  outL = 0;
  outR = 0;
  private readonly sr: number;

  constructor(sampleRate: number) {
    this.sr = sampleRate;
  }

  set(type: SvfType, freq: number, q = Math.SQRT1_2, gainDb = 0): this {
    const c = svfCoefs(type, freq, q, gainDb, this.sr);
    this.a1 = 1 / (1 + c.g * (c.g + c.k));
    this.a2 = c.g * this.a1;
    this.a3 = c.g * this.a2;
    this.m0 = c.m0;
    this.m1 = c.m1;
    this.m2 = c.m2;
    return this;
  }

  reset() {
    this.l1 = this.l2 = this.r1 = this.r2 = 0;
  }

  /** Track the input while switched off, so switching in cannot click. */
  idle(L: Float32Array, R: Float32Array, n: number) {
    this.l1 = this.r1 = 0;
    this.l2 = L[n - 1];
    this.r2 = R[n - 1];
  }

  /** Mono convenience for generators. */
  tick(x: number): number {
    const v3 = x - this.l2;
    const v1 = this.a1 * this.l1 + this.a2 * v3;
    const v2 = this.l2 + this.a2 * this.l1 + this.a3 * v3;
    this.l1 = 2 * v1 - this.l1;
    this.l2 = 2 * v2 - this.l2;
    return this.m0 * x + this.m1 * v1 + this.m2 * v2;
  }

  process(L: Float32Array, R: Float32Array, n: number) {
    const { a1, a2, a3, m0, m1, m2 } = this;
    let { l1, l2, r1, r2 } = this;
    for (let i = 0; i < n; i++) {
      const xl = L[i];
      let v3 = xl - l2;
      let v1 = a1 * l1 + a2 * v3;
      let v2 = l2 + a2 * l1 + a3 * v3;
      l1 = 2 * v1 - l1;
      l2 = 2 * v2 - l2;
      L[i] = m0 * xl + m1 * v1 + m2 * v2;

      const xr = R[i];
      v3 = xr - r2;
      v1 = a1 * r1 + a2 * v3;
      v2 = r2 + a2 * r1 + a3 * v3;
      r1 = 2 * v1 - r1;
      r2 = 2 * v2 - r2;
      R[i] = m0 * xr + m1 * v1 + m2 * v2;
    }
    // Flush denormals so silence stays cheap.
    this.l1 = Math.abs(l1) < 1e-20 ? 0 : l1;
    this.l2 = Math.abs(l2) < 1e-20 ? 0 : l2;
    this.r1 = Math.abs(r1) < 1e-20 ? 0 : r1;
    this.r2 = Math.abs(r2) < 1e-20 ? 0 : r2;
  }
}
