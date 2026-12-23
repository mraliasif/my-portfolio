/**
 * Reads the track at an arbitrary speed and pitch.
 *
 *  - Tape style (speed and pitch linked): pure windowed-sinc resampling.
 *  - Independent speed/pitch: a stereo-coherent, phase-locked phase vocoder
 *    changes the tempo first, then the same resampler sets the pitch.
 *
 * The whole track is in memory, so the vocoder can analyse two frames exactly
 * one hop apart for every output frame. That gives true phase increments with
 * no unwrapping and lets each frame's rotation be computed without any trig.
 */
import { Fft } from './fft.ts';

const TAPS = 24;
const HALF = TAPS / 2;
const PHASES = 512;
const CUTOFFS = [1, 0.84, 0.7, 0.59, 0.5];

let kernels: Float32Array[] | null = null;

function getKernels(): Float32Array[] {
  if (kernels) return kernels;
  kernels = CUTOFFS.map((cut) => {
    const fc = cut === 1 ? 0.96 : cut * 0.94;
    const t = new Float32Array((PHASES + 1) * TAPS);
    for (let p = 0; p <= PHASES; p++) {
      const frac = p / PHASES;
      let sum = 0;
      for (let i = 0; i < TAPS; i++) {
        const x = i - (HALF - 1) - frac;
        const s = x === 0 ? fc : Math.sin(Math.PI * fc * x) / (Math.PI * x);
        const w = x / HALF;
        const win =
          Math.abs(w) >= 1 ? 0 : 0.42 + 0.5 * Math.cos(Math.PI * w) + 0.08 * Math.cos(2 * Math.PI * w);
        t[p * TAPS + i] = s * win;
        sum += s * win;
      }
      for (let i = 0; i < TAPS; i++) t[p * TAPS + i] /= sum;
    }
    return t;
  });
  return kernels;
}

const N = 4096;
const HOP = N / 4;
const RING = 16384;
const MASK = RING - 1;

/** Tempo change by phase vocoder; output is pulled as a continuous stream. */
class Stretcher {
  private readonly fft = new Fft(N);
  private readonly win = new Float64Array(N);
  private readonly zr = new Float64Array(N);
  private readonly zi = new Float64Array(N);
  private readonly pr = new Float64Array(N);
  private readonly pi = new Float64Array(N);
  private readonly yr = new Float64Array(N);
  private readonly yi = new Float64Array(N);
  private readonly mag = new Float64Array(N / 2 + 1);
  private readonly peaks = new Int32Array(N / 2 + 1);
  readonly ringL = new Float32Array(RING);
  readonly ringR = new Float32Array(RING);
  /** Absolute stream index of the next frame start; everything before it is final. */
  ready = 0;
  private center = 0;
  private first = true;
  private sinceReset = 0;
  private readonly lowBins: number;

  constructor(sampleRate: number) {
    for (let i = 0; i < N; i++) this.win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    this.lowBins = Math.round((220 * N) / sampleRate);
  }

  start(pos: number, tempo: number) {
    this.ringL.fill(0);
    this.ringR.fill(0);
    // Three warm-up frames, so stream index 0 already has full overlap.
    this.ready = -3 * HOP - HOP;
    this.center = pos + (-3 * HOP - HOP + N / 2) * tempo;
    this.first = true;
    this.sinceReset = 0;
  }

  /** Source position that corresponds to a stream index. */
  sourceAt(index: number, tempo: number): number {
    return this.center + (index - (this.ready + N / 2)) * tempo;
  }

  private analyse(L: Float32Array, R: Float32Array, at: number, re: Float64Array, im: Float64Array) {
    const len = L.length;
    const { win } = this;
    for (let i = 0; i < N; i++) {
      const j = at + i;
      if (j >= 0 && j < len) {
        re[i] = L[j] * win[i];
        im[i] = R[j] * win[i];
      } else {
        re[i] = 0;
        im[i] = 0;
      }
    }
    this.fft.transform(re, im);
  }

  frame(L: Float32Array, R: Float32Array, tempo: number) {
    const { zr, zi, pr, pi, yr, yi, mag, peaks, win, ringL, ringR } = this;
    const at = Math.round(this.center) - N / 2;
    this.analyse(L, R, at, zr, zi);

    if (this.first) {
      yr.set(zr);
      yi.set(zi);
      this.first = false;
    } else {
      this.analyse(L, R, at - HOP, pr, pi);
      const H = N / 2;
      let rise = 0;
      let total = 1e-9;
      for (let k = 0; k <= H; k++) {
        const m = (N - k) & (N - 1);
        const e = Math.sqrt((zr[k] * zr[k] + zi[k] * zi[k] + zr[m] * zr[m] + zi[m] * zi[m]) / 2);
        mag[k] = e;
        if (k > this.lowBins) {
          const q = Math.sqrt((pr[k] * pr[k] + pi[k] * pi[k] + pr[m] * pr[m] + pi[m] * pi[m]) / 2);
          if (e > q) rise += e - q;
          total += e;
        }
      }
      // Percussive onset: take the source phases as they are, so hits stay sharp.
      this.sinceReset++;
      const onset = rise / total > 0.42 && this.sinceReset > Math.ceil(3 / Math.max(0.3, tempo));
      if (onset) this.sinceReset = 0;

      let np = 0;
      for (let k = 1; k < H; k++) {
        const e = mag[k];
        if (
          e > mag[k - 1] &&
          e >= mag[k + 1] &&
          (k < 2 || e > mag[k - 2]) &&
          (k > H - 2 || e >= mag[k + 2])
        )
          peaks[np++] = k;
      }
      if (np === 0) peaks[np++] = 1;

      let from = 0;
      for (let p = 0; p < np; p++) {
        const k = peaks[p];
        const to = p + 1 < np ? (k + peaks[p + 1]) >> 1 : H;
        let rr = 1;
        let ri = 0;
        if (!onset || k < this.lowBins) {
          const m = N - k;
          // sum over channels of Yprev * conj(Xprev)
          rr = yr[k] * pr[k] + yi[k] * pi[k] + yr[m] * pr[m] + yi[m] * pi[m];
          ri = yi[k] * pr[k] - yr[k] * pi[k] - (yi[m] * pr[m] - yr[m] * pi[m]);
          const h = Math.sqrt(rr * rr + ri * ri);
          if (h > 1e-12) {
            rr /= h;
            ri /= h;
          } else {
            rr = 1;
            ri = 0;
          }
        }
        for (let b = from; b <= to; b++) {
          const xr = zr[b];
          const xi = zi[b];
          yr[b] = xr * rr - xi * ri;
          yi[b] = xr * ri + xi * rr;
          if (b > 0 && b < H) {
            const m = N - b;
            const cr = zr[m];
            const ci = zi[m];
            yr[m] = cr * rr + ci * ri;
            yi[m] = ci * rr - cr * ri;
          }
        }
        from = to + 1;
      }
    }

    // Inverse FFT (swapped arguments) into scratch, then overlap-add.
    zr.set(yr);
    zi.set(yi);
    this.fft.transform(zi, zr);
    const s = this.ready;
    const scale = 1 / (N * 1.5);
    const tail = N - HOP;
    for (let i = 0; i < N; i++) {
      const j = (s + i) & MASK;
      const w = win[i] * scale;
      if (i < tail) {
        ringL[j] += zr[i] * w;
        ringR[j] += zi[i] * w;
      } else {
        ringL[j] = zr[i] * w;
        ringR[j] = zi[i] * w;
      }
    }
    this.ready += HOP;
    this.center += HOP * tempo;
  }
}

class Voice {
  /** Position in the track, in source samples. */
  pos = 0;
  private read = 0;
  stretching = false;
  private readonly st: Stretcher;

  constructor(sampleRate: number) {
    this.st = new Stretcher(sampleRate);
  }

  start(pos: number, stretching: boolean, tempo: number) {
    this.pos = pos;
    this.stretching = stretching;
    if (stretching) {
      this.st.start(pos, tempo);
      this.read = 0;
    }
  }

  render(
    L: Float32Array,
    R: Float32Array,
    outL: Float32Array,
    outR: Float32Array,
    n: number,
    tempo: number,
    r0: number,
    r1: number,
  ) {
    const rMax = Math.max(r0, r1);
    let ki = 0;
    while (ki < CUTOFFS.length - 1 && CUTOFFS[ki] > 1.02 / rMax) ki++;
    const table = getKernels()[ki];
    const dr = (r1 - r0) / n;

    if (!this.stretching) {
      const len = L.length;
      let pos = this.pos;
      if (r0 === 1 && r1 === 1 && pos === Math.floor(pos)) {
        for (let i = 0; i < n; i++) {
          const j = pos + i;
          const inside = j >= 0 && j < len;
          outL[i] = inside ? L[j] : 0;
          outR[i] = inside ? R[j] : 0;
        }
        this.pos = pos + n;
        return;
      }
      for (let i = 0; i < n; i++) {
        const ip = Math.floor(pos);
        const base = ip - (HALF - 1);
        if (base >= len || ip + HALF < 0) {
          outL[i] = 0;
          outR[i] = 0;
        } else {
          const fp = (pos - ip) * PHASES;
          const p0 = fp | 0;
          const t = fp - p0;
          const a = p0 * TAPS;
          const b = a + TAPS;
          let sl = 0;
          let sr = 0;
          if (base >= 0 && base + TAPS <= len) {
            for (let j = 0; j < TAPS; j++) {
              const w0 = table[a + j];
              const w = w0 + (table[b + j] - w0) * t;
              sl += L[base + j] * w;
              sr += R[base + j] * w;
            }
          } else {
            for (let j = 0; j < TAPS; j++) {
              const idx = base + j;
              if (idx < 0 || idx >= len) continue;
              const w = table[a + j] + (table[b + j] - table[a + j]) * t;
              sl += L[idx] * w;
              sr += R[idx] * w;
            }
          }
          outL[i] = sl;
          outR[i] = sr;
        }
        pos += r0 + dr * i;
      }
      this.pos = pos;
      return;
    }

    const st = this.st;
    const { ringL, ringR } = st;
    let read = this.read;
    const need = Math.ceil(read + n * rMax) + HALF + 1;
    while (st.ready < need) st.frame(L, R, tempo);
    if (r0 === 1 && r1 === 1 && read === Math.floor(read)) {
      for (let i = 0; i < n; i++) {
        outL[i] = ringL[(read + i) & MASK];
        outR[i] = ringR[(read + i) & MASK];
      }
      this.read = read + n;
      this.pos = st.sourceAt(this.read, tempo);
      return;
    }
    for (let i = 0; i < n; i++) {
      const ip = Math.floor(read);
      const base = ip - (HALF - 1);
      const fp = (read - ip) * PHASES;
      const p0 = fp | 0;
      const t = fp - p0;
      const a = p0 * TAPS;
      const b = a + TAPS;
      let sl = 0;
      let sr = 0;
      for (let j = 0; j < TAPS; j++) {
        const idx = (base + j) & MASK;
        const w = table[a + j] + (table[b + j] - table[a + j]) * t;
        sl += ringL[idx] * w;
        sr += ringR[idx] * w;
      }
      outL[i] = sl;
      outR[i] = sr;
      read += r0 + dr * i;
    }
    this.read = read;
    this.pos = st.sourceAt(read, tempo);
  }
}

const XFADE = 1024;

export class TrackSource {
  private L: Float32Array = new Float32Array(0);
  private R: Float32Array = new Float32Array(0);
  private cur: Voice;
  private old: Voice;
  private fade = XFADE;
  private lastRate = 1;
  private lastTempo = 1;
  private pendingSeek = -1;
  private readonly tl = new Float32Array(256);
  private readonly tr = new Float32Array(256);

  constructor(sampleRate: number) {
    getKernels();
    this.cur = new Voice(sampleRate);
    this.old = new Voice(sampleRate);
  }

  setTrack(L: Float32Array, R: Float32Array) {
    this.L = L;
    this.R = R;
    this.fade = XFADE;
    this.pendingSeek = -1;
    this.cur.start(0, this.cur.stretching, this.lastTempo);
  }

  get length() {
    return this.L.length;
  }

  get pos() {
    return this.pendingSeek >= 0 ? this.pendingSeek : this.cur.pos;
  }

  seek(pos: number, hard = false) {
    if (hard) {
      this.pendingSeek = -1;
      this.fade = XFADE;
      this.cur.start(pos, this.cur.stretching, this.lastTempo);
    } else this.pendingSeek = pos;
  }

  /** Snap to a speed/pitch without gliding there (used when rendering starts). */
  prime(speed: number, pitchFactor: number) {
    const tempo = speed / pitchFactor;
    const stretch = Math.abs(tempo - 1) > 0.0008;
    this.lastRate = pitchFactor;
    this.lastTempo = stretch ? tempo : 1;
    this.cur.start(this.pos, stretch, this.lastTempo);
    this.pendingSeek = -1;
    this.fade = XFADE;
  }

  /**
   * @param speed       source seconds consumed per output second
   * @param pitchFactor frequency multiplier heard at the output
   */
  render(outL: Float32Array, outR: Float32Array, n: number, speed: number, pitchFactor: number) {
    const tempo = speed / pitchFactor;
    const stretch = Math.abs(tempo - 1) > 0.0008;
    const useTempo = stretch ? tempo : 1;
    const fading = this.fade < XFADE;

    if (!fading && (this.pendingSeek >= 0 || stretch !== this.cur.stretching)) {
      const at = this.pendingSeek >= 0 ? this.pendingSeek : this.cur.pos;
      this.pendingSeek = -1;
      const v = this.old;
      this.old = this.cur;
      this.cur = v;
      this.cur.start(at, stretch, useTempo);
      this.fade = 0;
    }

    const r0 = this.lastRate;
    const r1 = pitchFactor;
    this.cur.render(this.L, this.R, outL, outR, n, this.cur.stretching ? tempo : 1, r0, r1);
    if (this.fade < XFADE) {
      const { tl, tr } = this;
      this.old.render(this.L, this.R, tl, tr, n, this.old.stretching ? tempo : 1, r0, r1);
      for (let i = 0; i < n; i++) {
        const x = Math.min(1, (this.fade + i) / XFADE);
        const g = x * x * (3 - 2 * x);
        outL[i] = tl[i] + (outL[i] - tl[i]) * g;
        outR[i] = tr[i] + (outR[i] - tr[i]) * g;
      }
      this.fade += n;
    }
    this.lastRate = r1;
    this.lastTempo = useTempo;
  }
}
