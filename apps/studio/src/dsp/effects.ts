import { TAU, clamp } from './math.ts';
import { Svf } from './svf.ts';

const LN2 = Math.LN2;
const logCosh = (x: number) => {
  const a = Math.abs(x);
  return a + Math.log1p(Math.exp(-2 * a)) - LN2;
};

/** tanh waveshaper with first-order antiderivative antialiasing. */
class Shaper {
  private x1 = 0;
  private f1 = 0;
  tick(x: number): number {
    const f = logCosh(x);
    const dx = x - this.x1;
    const y = Math.abs(dx) < 1e-4 ? Math.tanh((x + this.x1) * 0.5) : (f - this.f1) / dx;
    this.x1 = x;
    this.f1 = f;
    return y;
  }
}

class DriveStage {
  private readonly l = new Shaper();
  private readonly r = new Shaper();
  private dcL = 0;
  private dcR = 0;
  private readonly dc: number;
  constructor(sampleRate: number) {
    this.dc = 1 - Math.exp((-TAU * 8) / sampleRate);
  }
  process(
    L: Float32Array,
    R: Float32Array,
    n: number,
    drive: number,
    bias: number,
    comp: number,
    mix: number,
  ) {
    const off = Math.tanh(bias);
    for (let i = 0; i < n; i++) {
      let a = (this.l.tick(L[i] * drive + bias) - off) * comp;
      let b = (this.r.tick(R[i] * drive + bias) - off) * comp;
      this.dcL += this.dc * (a - this.dcL);
      this.dcR += this.dc * (b - this.dcR);
      a -= this.dcL;
      b -= this.dcR;
      L[i] += (a - L[i]) * mix;
      R[i] += (b - R[i]) * mix;
    }
  }
}

/** Tape wow and flutter: a slowly wandering delay. */
class Wow {
  private readonly bufL: Float32Array;
  private readonly bufR: Float32Array;
  private readonly mask: number;
  private w = 0;
  private p1 = 0;
  private p2 = 0.3;
  private p3 = 0.7;
  private d = 0;
  private readonly sr: number;
  constructor(sampleRate: number) {
    this.sr = sampleRate;
    const size = 1 << Math.ceil(Math.log2(0.03 * sampleRate));
    this.bufL = new Float32Array(size);
    this.bufR = new Float32Array(size);
    this.mask = size - 1;
  }
  process(L: Float32Array, R: Float32Array, n: number, amt: number) {
    const { sr, bufL, bufR, mask } = this;
    this.p1 = (this.p1 + (0.55 * n) / sr) % 1;
    this.p2 = (this.p2 + (0.83 * n) / sr) % 1;
    this.p3 = (this.p3 + (6.7 * n) / sr) % 1;
    const m =
      1 +
      0.6 * Math.sin(TAU * this.p1) +
      0.4 * Math.sin(TAU * this.p2) +
      0.035 * Math.sin(TAU * this.p3);
    const target = amt * 0.0042 * sr * m;
    const step = (target - this.d) / n;
    let { w, d } = this;
    for (let i = 0; i < n; i++) {
      bufL[w] = L[i];
      bufR[w] = R[i];
      d += step;
      const rp = w - d + mask + 1;
      const ri = Math.floor(rp);
      const f = rp - ri;
      // Hermite interpolation keeps the top end intact.
      const i0 = (ri - 1) & mask;
      const i1 = ri & mask;
      const i2 = (ri + 1) & mask;
      const i3 = (ri + 2) & mask;
      if (d >= 2) {
        L[i] = hermite(bufL[i0], bufL[i1], bufL[i2], bufL[i3], f);
        R[i] = hermite(bufR[i0], bufR[i1], bufR[i2], bufR[i3], f);
      } else {
        L[i] = d === 0 ? bufL[i1] : bufL[i1] + (bufL[i2] - bufL[i1]) * f;
        R[i] = d === 0 ? bufR[i1] : bufR[i1] + (bufR[i2] - bufR[i1]) * f;
      }
      w = (w + 1) & mask;
    }
    this.w = w;
    this.d = d;
  }
}

function hermite(a: number, b: number, c: number, d: number, t: number): number {
  const c1 = 0.5 * (c - a);
  const c2 = a - 2.5 * b + 2 * c - 0.5 * d;
  const c3 = 0.5 * (d - a) + 1.5 * (b - c);
  return ((c3 * t + c2) * t + c1) * t + b;
}

class Crusher {
  private ph = 1;
  private hl = 0;
  private hr = 0;
  process(L: Float32Array, R: Float32Array, n: number, amt: number) {
    const steps = Math.pow(2, 13 - 8.5 * amt) / 2;
    const inc = 1 / (1 + amt * amt * 7);
    const mix = Math.min(1, amt * 12);
    for (let i = 0; i < n; i++) {
      this.ph += inc;
      if (this.ph >= 1) {
        this.ph -= 1;
        this.hl = Math.round(L[i] * steps) / steps;
        this.hr = Math.round(R[i] * steps) / steps;
      }
      L[i] += (this.hl - L[i]) * mix;
      R[i] += (this.hr - R[i]) * mix;
    }
  }
}

class Compressor {
  private env = 0;
  private readonly at: number;
  private readonly rl: number;
  constructor(sampleRate: number) {
    this.at = 1 - Math.exp(-1 / (0.01 * sampleRate));
    this.rl = 1 - Math.exp(-1 / (0.18 * sampleRate));
  }
  process(L: Float32Array, R: Float32Array, n: number, amt: number) {
    const thr = -12 - 16 * amt;
    const slope = 1 - 1 / (1 + 3 * amt);
    const makeup = -thr * slope * 0.55;
    for (let i = 0; i < n; i++) {
      const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      const over = p > 1e-6 ? Math.max(0, 8.685889638 * Math.log(p) - thr) : 0;
      this.env += (over > this.env ? this.at : this.rl) * (over - this.env);
      const g = Math.exp((makeup - this.env * slope) * 0.1151292546);
      L[i] *= g;
      R[i] *= g;
    }
  }
}

/** Everything that colours the signal before the spatial effects. */
export class ColorChain {
  private readonly wow: Wow;
  private readonly sat: DriveStage;
  private readonly grit: DriveStage;
  private readonly warmDrive: DriveStage;
  private readonly dist: DriveStage;
  private readonly crush = new Crusher();
  private readonly comp: Compressor;
  private readonly warmLow: Svf;
  private readonly warmHigh: Svf;
  private readonly muffle1: Svf;
  private readonly soft: Svf;
  private readonly distTone: Svf;

  constructor(sampleRate: number) {
    this.wow = new Wow(sampleRate);
    this.sat = new DriveStage(sampleRate);
    this.grit = new DriveStage(sampleRate);
    this.warmDrive = new DriveStage(sampleRate);
    this.dist = new DriveStage(sampleRate);
    this.comp = new Compressor(sampleRate);
    this.warmLow = new Svf(sampleRate);
    this.warmHigh = new Svf(sampleRate);
    this.muffle1 = new Svf(sampleRate);
    this.soft = new Svf(sampleRate);
    this.distTone = new Svf(sampleRate);
  }

  process(
    L: Float32Array,
    R: Float32Array,
    n: number,
    p: {
      wow: number;
      saturation: number;
      warmth: number;
      grit: number;
      distortion: number;
      crush: number;
      muffle: number;
      softHighs: number;
      compression: number;
    },
  ) {
    const EPS = 0.002;
    this.wow.process(L, R, n, p.wow < EPS ? 0 : p.wow);
    if (p.saturation > EPS) {
      const d = 1 + 5 * p.saturation;
      this.sat.process(L, R, n, d, 0, Math.pow(d, -0.62), Math.min(1, p.saturation * 4));
    }
    if (p.warmth > EPS) {
      this.warmLow.set('lowshelf', 190, 0.6, 4 * p.warmth).process(L, R, n);
      this.warmDrive.process(L, R, n, 1.2, 0.35 * p.warmth, 0.9, 0.7 * p.warmth);
      this.warmHigh.set('highshelf', 5200, 0.6, -5 * p.warmth).process(L, R, n);
    }
    if (p.grit > EPS) {
      const d = 1 + 9 * p.grit;
      this.grit.process(L, R, n, d, 0.4 * p.grit, Math.pow(d, -0.68), 0.75 * Math.min(1, p.grit * 3));
    }
    if (p.distortion > EPS) {
      const d = 1 + 34 * p.distortion * p.distortion + 4 * p.distortion;
      this.dist.process(L, R, n, d, 0.15, Math.pow(d, -0.6), Math.min(1, p.distortion * 5));
      this.distTone.set('highshelf', 5000, 0.6, -7 * p.distortion).process(L, R, n);
    }
    if (p.crush > EPS) this.crush.process(L, R, n, p.crush);
    if (p.softHighs > EPS)
      this.soft.set('highshelf', 4200, 0.6, -16 * p.softHighs).process(L, R, n);
    if (p.muffle > EPS)
      this.muffle1
        .set('lowpass', 19000 * Math.pow(700 / 19000, p.muffle), 0.75)
        .process(L, R, n);
    else this.muffle1.idle(L, R, n);
    if (p.compression > EPS) this.comp.process(L, R, n, clamp(p.compression, 0, 1));
  }
}

/** Stereo delay with darkening, slightly crossed repeats. */
export class Echo {
  private readonly bufL: Float32Array;
  private readonly bufR: Float32Array;
  private readonly mask: number;
  private idle = true;
  private w = 0;
  private d = -1;
  private lpL = 0;
  private lpR = 0;
  private hpL = 0;
  private hpR = 0;
  private readonly sr: number;
  constructor(sampleRate: number) {
    this.sr = sampleRate;
    const size = 1 << Math.ceil(Math.log2(1.6 * sampleRate));
    this.bufL = new Float32Array(size);
    this.bufR = new Float32Array(size);
    this.mask = size - 1;
  }
  process(L: Float32Array, R: Float32Array, n: number, time: number, fb: number, mix: number) {
    const { sr, bufL, bufR, mask } = this;
    if (mix === 0) {
      if (!this.idle) {
        bufL.fill(0);
        bufR.fill(0);
        this.idle = true;
      }
      this.d = -1;
      return;
    }
    this.idle = false;
    const target = clamp(time, 0.02, 1.5) * sr;
    if (this.d < 0) this.d = target;
    const step = (target - this.d) / n;
    const lpc = 1 - Math.exp((-TAU * 4200) / sr);
    const hpc = 1 - Math.exp((-TAU * 160) / sr);
    const f = clamp(fb, 0, 0.92);
    let { w, d } = this;
    for (let i = 0; i < n; i++) {
      d += step;
      const rp = w - d + mask + 1;
      const ri = Math.floor(rp);
      const t = rp - ri;
      const a = ri & mask;
      const b = (ri + 1) & mask;
      const yl = bufL[a] + (bufL[b] - bufL[a]) * t;
      const yr = bufR[a] + (bufR[b] - bufR[a]) * t;
      this.lpL += lpc * (yl - this.lpL);
      this.lpR += lpc * (yr - this.lpR);
      this.hpL += hpc * (this.lpL - this.hpL);
      this.hpR += hpc * (this.lpR - this.hpR);
      const wl = this.lpL - this.hpL;
      const wr = this.lpR - this.hpR;
      bufL[w] = L[i] + (wl * 0.72 + wr * 0.28) * f + 1e-18;
      bufR[w] = R[i] + (wr * 0.72 + wl * 0.28) * f + 1e-18;
      w = (w + 1) & mask;
      L[i] += wl * mix;
      R[i] += wr * mix;
    }
    this.w = w;
    this.d = d;
  }
}

/** Look-ahead limiter: sliding minimum plus a box average guarantees the ceiling. */
export class Limiter {
  readonly latency = 96;
  private readonly bufL = new Float32Array(128);
  private readonly bufR = new Float32Array(128);
  private readonly hist = new Float64Array(96).fill(1);
  private readonly dqV = new Float64Array(128);
  private readonly dqI = new Float64Array(128);
  private head = 0;
  private tail = 0;
  private t = 0;
  private sum = 96;
  private env = 1;
  private readonly rel: number;
  private readonly ceiling: number;
  /** Smallest gain applied in the last block. */
  reduction = 1;

  constructor(sampleRate: number, ceiling = 0.966) {
    this.rel = 1 - Math.exp(-1 / (0.12 * sampleRate));
    this.ceiling = ceiling;
  }

  process(L: Float32Array, R: Float32Array, n: number) {
    const W = this.latency;
    let least = 1;
    for (let i = 0; i < n; i++) {
      const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      const want = p > this.ceiling ? this.ceiling / p : 1;
      if (want < this.env) this.env = want;
      else this.env += this.rel * (want - this.env);
      const t = this.t;
      while (this.tail > this.head && this.dqV[(this.tail - 1) & 127] >= this.env) this.tail--;
      this.dqV[this.tail & 127] = this.env;
      this.dqI[this.tail & 127] = t;
      this.tail++;
      while (this.dqI[this.head & 127] <= t - W) this.head++;
      const m = this.dqV[this.head & 127];
      const h = t % W;
      this.sum += m - this.hist[h];
      this.hist[h] = m;
      const g = Math.min(1, this.sum / W);
      if (g < least) least = g;
      const wi = t & 127;
      const ri = (t - (W - 1)) & 127;
      this.bufL[wi] = L[i];
      this.bufR[wi] = R[i];
      L[i] = this.bufL[ri] * g;
      R[i] = this.bufR[ri] * g;
      this.t++;
    }
    this.reduction = least;
  }
}
