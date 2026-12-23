import { TAU, clamp } from './math.ts';

/**
 * 16-line feedback delay network with a Hadamard mixing matrix, allpass input
 * diffusion and slow line modulation. Unlike a convolution reverb, size, decay
 * and tone can be moved while it is sounding.
 */
const LINES = 16;
const MAX_BLOCK = 128;
const BASE_MS = [
  31.3, 34.7, 38.9, 41.9, 45.7, 49.1, 53.3, 57.1, 61.3, 65.9, 70.3, 74.9, 79.3, 84.7, 90.1, 96.7,
];
const DIFF_L = [4.77, 3.59, 12.73, 9.31];
const DIFF_R = [5.13, 3.87, 11.91, 10.07];
const DIFF_G = [0.72, 0.72, 0.6, 0.6];

class Allpass {
  private readonly buf: Float32Array;
  private i = 0;
  private readonly g: number;
  constructor(len: number, g: number) {
    this.buf = new Float32Array(Math.max(1, Math.round(len)));
    this.g = g;
  }
  process(x: Float32Array, n: number) {
    const { buf, g } = this;
    const len = buf.length;
    let i = this.i;
    for (let s = 0; s < n; s++) {
      const d = buf[i];
      const v = x[s] - g * d;
      buf[i] = v;
      if (++i >= len) i = 0;
      x[s] = d + g * v;
    }
    this.i = i;
  }
  clear() {
    this.buf.fill(0);
  }
}

export class Reverb {
  private readonly sr: number;
  private readonly lines: Float32Array[] = [];
  private readonly mask: number;
  private w = 0;
  private readonly lp = new Float64Array(LINES);
  private readonly gain = new Float64Array(LINES);
  private readonly delay = new Float64Array(LINES);
  private readonly delayStep = new Float64Array(LINES);
  private readonly phase = new Float64Array(LINES);
  private readonly rate = new Float64Array(LINES);
  private readonly bus = Array.from({ length: LINES }, () => new Float32Array(MAX_BLOCK));
  private readonly xl = new Float32Array(MAX_BLOCK);
  private readonly xr = new Float32Array(MAX_BLOCK);
  private readonly apL: Allpass[];
  private readonly apR: Allpass[];
  private readonly preL: Float32Array;
  private readonly preR: Float32Array;
  private readonly preMask: number;
  private preDelay = 0;
  private pw = 0;
  private hpL = 0;
  private hpR = 0;
  private primed = false;

  constructor(sampleRate: number) {
    this.sr = sampleRate;
    const max = Math.ceil((BASE_MS[LINES - 1] / 1000) * 1.75 * sampleRate) + 64;
    const size = 1 << Math.ceil(Math.log2(max));
    this.mask = size - 1;
    for (let i = 0; i < LINES; i++) {
      this.lines.push(new Float32Array(size));
      this.phase[i] = (i * 0.618034) % 1;
      this.rate[i] = 0.11 + 0.047 * ((i * 7) % LINES);
    }
    const ms = sampleRate / 1000;
    this.apL = DIFF_L.map((d, i) => new Allpass(d * ms, DIFF_G[i]));
    this.apR = DIFF_R.map((d, i) => new Allpass(d * ms, DIFF_G[i]));
    const pre = 1 << Math.ceil(Math.log2(0.26 * sampleRate));
    this.preL = new Float32Array(pre);
    this.preR = new Float32Array(pre);
    this.preMask = pre - 1;
  }

  clear() {
    for (const l of this.lines) l.fill(0);
    this.lp.fill(0);
    this.preL.fill(0);
    this.preR.fill(0);
    this.apL.forEach((a) => a.clear());
    this.apR.forEach((a) => a.clear());
    this.hpL = this.hpR = 0;
    this.primed = false;
  }

  /**
   * @param size  0..1, scales the delay lines from small room to huge space
   * @param decay RT60 in seconds
   * @param tone  0 dark .. 1 bright
   */
  process(
    inL: Float32Array,
    inR: Float32Array,
    outL: Float32Array,
    outR: Float32Array,
    n: number,
    size: number,
    decay: number,
    tone: number,
    predelay: number,
  ) {
    const { sr, lines, mask, lp, gain, delay, delayStep, phase, rate } = this;
    const scale = 0.28 + 1.4 * clamp(size, 0, 1);
    const damp = 1 - Math.exp((-TAU * (1300 * Math.pow(11, clamp(tone, 0, 1)))) / sr);
    const depth = (0.00012 + 0.00025 * size) * sr;
    let loss = 0;
    for (let i = 0; i < LINES; i++) {
      phase[i] = (phase[i] + (rate[i] * n) / sr) % 1;
      const target = (BASE_MS[i] / 1000) * scale * sr + depth * (1 + Math.sin(TAU * phase[i]));
      if (!this.primed) delay[i] = target;
      delayStep[i] = (target - delay[i]) / n;
      gain[i] = Math.pow(10, (-3 * target) / (sr * Math.max(0.1, decay)));
      loss += gain[i] * gain[i];
    }
    const preTarget = clamp(predelay, 0, 0.25) * sr;
    if (!this.primed) this.preDelay = preTarget;
    const preStep = (preTarget - this.preDelay) / n;
    this.primed = true;
    // Keep the wet level steady as decay changes.
    const norm = Math.sqrt(Math.max(1e-4, 1 - loss / LINES)) * 0.62;
    const hpc = 1 - Math.exp((-TAU * 110) / sr);

    let { pw, hpL, hpR, preDelay } = this;
    const { w, preL, preR, preMask, apL, apR, xl, xr, bus } = this;

    for (let s = 0; s < n; s++) {
      preL[pw] = inL[s];
      preR[pw] = inR[s];
      preDelay += preStep;
      const pp = pw - preDelay + preMask + 1;
      const pi = pp | 0;
      const pf = pp - pi;
      const pa = pi & preMask;
      const pb = (pi + 1) & preMask;
      const l = preL[pa] + (preL[pb] - preL[pa]) * pf;
      const r = preR[pa] + (preR[pb] - preR[pa]) * pf;
      pw = (pw + 1) & preMask;
      hpL += hpc * (l - hpL);
      hpR += hpc * (r - hpR);
      xl[s] = l - hpL;
      xr[s] = r - hpR;
    }
    for (let a = 0; a < 4; a++) {
      apL[a].process(xl, n);
      apR[a].process(xr, n);
    }

    // The shortest line is far longer than a block, so each line can be read,
    // damped and later written a whole block at a time.
    outL.fill(0, 0, n);
    outR.fill(0, 0, n);
    for (let i = 0; i < LINES; i++) {
      const buf = lines[i];
      const v = bus[i];
      const out = i & 1 ? outR : outL;
      const sign = (i & 2 ? -1 : 1) * norm;
      const step = delayStep[i];
      const g = gain[i] * 0.25;
      let d = delay[i];
      let z = lp[i];
      for (let s = 0; s < n; s++) {
        d += step;
        const rp = w + s - d + mask + 1;
        const ri = rp | 0;
        const a = buf[ri & mask];
        const y = a + (buf[(ri + 1) & mask] - a) * (rp - ri);
        z += damp * (y - z);
        v[s] = z * g;
        out[s] += y * sign;
      }
      delay[i] = d;
      lp[i] = z;
    }
    for (let h = 1; h < LINES; h <<= 1) {
      for (let i = 0; i < LINES; i++) {
        if (i & h) continue;
        const p = bus[i];
        const q = bus[i + h];
        for (let s = 0; s < n; s++) {
          const a = p[s];
          const b = q[s];
          p[s] = a + b;
          q[s] = a - b;
        }
      }
    }
    for (let i = 0; i < LINES; i++) {
      const buf = lines[i];
      const v = bus[i];
      const x = i & 1 ? xr : xl;
      const g = i & 4 ? -0.5 : 0.5;
      for (let s = 0; s < n; s++) buf[(w + s) & mask] = v[s] + x[s] * g + 1e-18;
    }
    this.w = (w + n) & mask;
    this.pw = pw;
    this.hpL = hpL;
    this.hpR = hpR;
    this.preDelay = preDelay;
  }
}
