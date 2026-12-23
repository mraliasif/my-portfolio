/**
 * Every ambient sound is synthesised here, from scratch. No recordings are
 * shipped, so there is nothing to license. Each generator returns a stereo
 * buffer that loops without a seam.
 */
import { Brown, Pink, Rng, TAU, clamp, dbToGain } from '../dsp/math.ts';
import { Reverb } from '../dsp/reverb.ts';
import { Svf, type SvfType } from '../dsp/svf.ts';
import type { AmbientId } from './catalog.ts';

export interface Stereo {
  L: Float32Array;
  R: Float32Array;
}

class Canvas {
  readonly L: Float32Array;
  readonly R: Float32Array;
  readonly n: number;
  readonly sr: number;
  readonly rng: Rng;

  constructor(sr: number, seconds: number, rng: Rng) {
    this.sr = sr;
    this.n = Math.round(sr * seconds);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
    this.rng = rng;
  }

  sub(): Canvas {
    return new Canvas(this.sr, this.n / this.sr, this.rng);
  }

  /** Fill with independent noise in each channel. */
  noise(color: 'white' | 'pink' | 'brown', gain = 1): this {
    for (const ch of [this.L, this.R]) {
      const p = new Pink();
      const b = new Brown();
      for (let i = 0; i < this.n; i++) {
        const w = this.rng.bi();
        ch[i] += gain * (color === 'white' ? w * 0.5 : color === 'pink' ? p.next(w) : b.next(w));
      }
    }
    return this;
  }

  filter(type: SvfType, freq: number, q = 0.707, gain = 0): this {
    new Svf(this.sr).set(type, freq, q, gain).process(this.L, this.R, this.n);
    return this;
  }

  /** Filter whose cutoff follows a function of time (seconds). */
  sweep(type: SvfType, freq: (t: number) => number, q = 0.707): this {
    const f = new Svf(this.sr);
    for (let i = 0; i < this.n; i += 64) {
      const m = Math.min(64, this.n - i);
      f.set(type, freq(i / this.sr), q);
      f.process(this.L.subarray(i, i + m), this.R.subarray(i, i + m), m);
    }
    return this;
  }

  shape(l: (t: number) => number, r: (t: number) => number = l): this {
    let al = l(0);
    let ar = r(0);
    for (let i = 0; i < this.n; i += 64) {
      const m = Math.min(64, this.n - i);
      const bl = l((i + m) / this.sr);
      const br = r((i + m) / this.sr);
      for (let j = 0; j < m; j++) {
        this.L[i + j] *= al + ((bl - al) * j) / m;
        this.R[i + j] *= ar + ((br - ar) * j) / m;
      }
      al = bl;
      ar = br;
    }
    return this;
  }

  add(o: Stereo, gain = 1): this {
    for (let i = 0; i < this.n; i++) {
      this.L[i] += o.L[i] * gain;
      this.R[i] += o.R[i] * gain;
    }
    return this;
  }

  /** Add a mono event with constant-power panning (pan -1..1). */
  put(at: number, len: number, pan: number, gain: number, fn: (i: number) => number) {
    const s = Math.floor(at * this.sr);
    const a = ((pan + 1) * Math.PI) / 4;
    const gl = Math.cos(a) * gain;
    const gr = Math.sin(a) * gain;
    const m = Math.min(Math.ceil(len * this.sr), this.n - s);
    for (let i = 0; i < m; i++) {
      const v = fn(i);
      this.L[s + i] += v * gl;
      this.R[s + i] += v * gr;
    }
  }

  /** Damped sine, rendered with a two-multiply recurrence. */
  ring(at: number, freq: number, decay: number, len: number, pan: number, gain: number, attack: number) {
    const { L, R, sr } = this;
    const s = Math.floor(at * sr);
    const m = Math.min(Math.ceil(len * sr), this.n - s);
    const p = ((pan + 1) * Math.PI) / 4;
    const gl = Math.cos(p) * gain;
    const gr = Math.sin(p) * gain;
    const w = (TAU * freq) / sr;
    const r = Math.exp(-1 / (decay * sr));
    const c1 = 2 * r * Math.cos(w);
    const c2 = r * r;
    const ph = this.rng.next() * TAU;
    let y1 = Math.sin(ph - w) / r;
    let y2 = Math.sin(ph - 2 * w) / (r * r);
    const ramp = 1 / Math.max(1, attack * sr);
    let env = 0;
    for (let i = 0; i < m; i++) {
      const y = c1 * y1 - c2 * y2;
      y2 = y1;
      y1 = y;
      if (env < 1) env += ramp;
      const v = env < 1 ? y * env : y;
      L[s + i] += v * gl;
      R[s + i] += v * gr;
    }
  }

  /** The wet signal is dark, so it is computed at half rate and interpolated. */
  reverb(mix: number, size: number, decay: number, tone: number, dry = 1): this {
    const rv = new Reverb(this.sr / 2);
    const { L, R, n } = this;
    const il = new Float32Array(64);
    const ir = new Float32Array(64);
    const a = new Float32Array(64);
    const b = new Float32Array(64);
    let pa = 0;
    let pb = 0;
    for (let i = 0; i + 128 <= n; i += 128) {
      for (let j = 0; j < 64; j++) {
        il[j] = (L[i + 2 * j] + L[i + 2 * j + 1]) * 0.5;
        ir[j] = (R[i + 2 * j] + R[i + 2 * j + 1]) * 0.5;
      }
      rv.process(il, ir, a, b, 64, size, decay, tone, 0.01);
      for (let j = 0; j < 64; j++) {
        const k = i + 2 * j;
        L[k] = L[k] * dry + (pa + a[j]) * 0.5 * mix;
        R[k] = R[k] * dry + (pb + b[j]) * 0.5 * mix;
        L[k + 1] = L[k + 1] * dry + a[j] * mix;
        R[k + 1] = R[k + 1] * dry + b[j] * mix;
        pa = a[j];
        pb = b[j];
      }
    }
    return this;
  }
}

/** Sine by recurrence, much cheaper than calling Math.sin per sample. */
function osc(w: number, phase = 0): () => number {
  const c = 2 * Math.cos(w);
  let a = Math.sin(phase - w);
  let b = Math.sin(phase - 2 * w);
  return () => {
    const y = c * a - b;
    b = a;
    a = y;
    return y;
  };
}

/** Smooth random curve in 0..1, with roughly `rate` changes per second. */
function drift(rng: Rng, rate: number, seconds: number): (t: number) => number {
  const pts = Array.from({ length: Math.ceil(seconds * rate) + 4 }, () => rng.next());
  return (t) => {
    const x = Math.max(0, t * rate);
    const i = Math.min(pts.length - 2, Math.floor(x));
    const f = Math.min(1, x - i);
    return pts[i] + (pts[i + 1] - pts[i]) * (0.5 - 0.5 * Math.cos(Math.PI * f));
  };
}

function poisson(c: Canvas, perSecond: number, fn: (t: number) => void) {
  const end = c.n / c.sr;
  let t = 0;
  for (;;) {
    t += -Math.log(1 - c.rng.next()) / perSecond;
    if (t >= end) return;
    fn(t);
  }
}

/** Short decaying pings: the individual drops inside rain. */
function drops(c: Canvas, perSecond: number, lo: number, hi: number, decayMs: number, gain: number) {
  const { rng, sr } = c;
  poisson(c, perSecond, (t) => {
    const f = lo * Math.pow(hi / lo, rng.next());
    const tau = (decayMs / 1000) * rng.range(0.5, 1.5);
    const s = osc((TAU * f) / sr);
    const k = Math.exp(-1 / (tau * sr));
    let e = 1;
    const amp = gain * (0.12 + Math.pow(rng.next(), 4));
    c.put(t, tau * 6, rng.bi() * 0.9, amp, (i) => {
      e *= k;
      return s() * e * Math.min(1, i / 8);
    });
  });
}

function chirp(
  c: Canvas,
  at: number,
  len: number,
  pan: number,
  gain: number,
  freq: (x: number) => number,
  trill = 0,
  trillRate = 30,
) {
  let ph = 0;
  const m = len * c.sr;
  c.put(at, len, pan, gain, (i) => {
    const x = i / m;
    const f = freq(x) * (1 + trill * Math.sin((TAU * trillRate * i) / c.sr));
    ph += (TAU * f) / c.sr;
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, x)), 0.7);
    return (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * env;
  });
}

function cricket(cycles: number, m: number): () => number {
  const s = osc(TAU * cycles);
  const e = osc(Math.PI / m);
  return () => s() * e();
}

function birdsong(c: Canvas, density: number, gain: number) {
  const { rng } = c;
  const end = c.n / c.sr;
  const birds = Array.from({ length: 5 }, (_, i) => ({
    kind: i % 4,
    base: rng.range(2300, 4600),
    pan: rng.bi() * 0.85,
    level: rng.range(0.35, 1),
    gap: rng.range(2.2, 5.5) / density,
  }));
  for (const b of birds) {
    let t = rng.range(0, b.gap);
    while (t < end - 1.5) {
      const g = gain * b.level * rng.range(0.6, 1);
      if (b.kind === 0) {
        const k = 2 + Math.floor(rng.next() * 3);
        for (let j = 0; j < k; j++) {
          const f = b.base * rng.range(0.92, 1.1);
          chirp(c, t, 0.11, b.pan, g, (x) => f * (1.18 - 0.35 * x));
          t += rng.range(0.15, 0.21);
        }
      } else if (b.kind === 1) {
        const f = b.base;
        chirp(c, t, rng.range(0.4, 0.75), b.pan, g * 0.8, (x) => f * (1 + 0.1 * Math.sin(3 * x)), 0.07, 24);
        t += 0.8;
      } else if (b.kind === 2) {
        const f = b.base * 0.72;
        chirp(c, t, 0.24, b.pan, g, (x) => f * (1.24 - 0.06 * x));
        chirp(c, t + 0.29, 0.34, b.pan, g, (x) => f * (1 - 0.04 * x));
        t += 0.7;
      } else {
        const k = 5 + Math.floor(rng.next() * 6);
        for (let j = 0; j < k; j++) {
          const f = b.base * 1.15;
          chirp(c, t, 0.045, b.pan, g * 0.75, (x) => f * (0.86 + 0.32 * x));
          t += 0.075;
        }
      }
      t += b.gap * rng.range(0.5, 1.6);
    }
  }
}

/** One struck object made of decaying partials. */
function strike(
  c: Canvas,
  at: number,
  f0: number,
  partials: readonly (readonly [ratio: number, amp: number, decay: number])[],
  pan: number,
  gain: number,
  attack: number,
  beat = 0,
) {
  const { sr } = c;
  for (const [ratio, amp, decay] of partials) {
    const f = f0 * ratio;
    if (f > sr * 0.42) continue;
    const p = clamp(pan + c.rng.bi() * 0.15, -1, 1);
    c.ring(at, f, decay, decay * 6, p, gain * amp, attack);
    if (beat) c.ring(at, f + beat, decay, decay * 6, p, gain * amp, attack);
  }
}

const BOWL = [
  [1, 1, 5.2],
  [2.71, 0.55, 3.4],
  [5.12, 0.22, 1.8],
  [8.1, 0.07, 0.8],
] as const;
const TUBE = [
  [1, 1, 1.7],
  [2.756, 0.5, 0.9],
  [5.404, 0.24, 0.4],
  [8.933, 0.1, 0.18],
] as const;

type Gen = { seconds: number; level: number; make: (c: Canvas) => void };

const GEN: Record<AmbientId, Gen> = {
  rain: {
    seconds: 24,
    level: -27,
    make(c) {
      const s = drift(c.rng, 0.25, 40);
      c.noise('pink', 0.34).filter('highpass', 700).filter('highshelf', 5200, 0.7, 3).shape((t) => 0.85 + 0.3 * s(t));
      drops(c, 260, 1700, 7600, 3.2, 0.3);
      drops(c, 26, 900, 2600, 7, 0.24);
    },
  },
  heavyRain: {
    seconds: 24,
    level: -23,
    make(c) {
      const s = drift(c.rng, 0.35, 40);
      c.noise('white', 0.42).filter('highpass', 420).filter('lowpass', 8500).shape((t) => 0.8 + 0.4 * s(t));
      c.add(c.sub().noise('brown', 0.9).filter('bandpass', 260, 0.5));
      drops(c, 750, 1200, 6500, 2.6, 0.3);
      drops(c, 60, 500, 1700, 9, 0.28);
    },
  },
  thunder: {
    seconds: 52,
    level: -25,
    make(c) {
      const { rng } = c;
      const s = drift(rng, 0.2, 70);
      c.noise('pink', 0.2).filter('highpass', 500).shape((t) => 0.7 + 0.5 * s(t));
      drops(c, 220, 1500, 6500, 3, 0.18);
      const roll = c.sub().noise('brown', 3.4).filter('lowpass', 150, 0.6).filter('highpass', 26);
      const body = c.sub().noise('brown', 2.2).filter('bandpass', 280, 0.5);
      const strikes = [4, 17.5, 33, 43.5].map((t) => ({
        t: t + rng.range(-1, 1),
        near: rng.range(0.45, 1),
        rolls: Array.from({ length: 6 }, () => [rng.range(0.2, 5), rng.range(0.25, 0.8), rng.range(0.3, 0.9)]),
      }));
      const env = (t: number, fast: number) => {
        let e = 0;
        for (const k of strikes) {
          const x = t - k.t;
          if (x < 0) continue;
          e += k.near * Math.min(1, x / 0.05) * Math.exp(-x / (0.8 * fast));
          for (const [at, amp, d] of k.rolls)
            if (x > at) e += k.near * amp * Math.min(1, (x - at) / 0.35) * Math.exp(-(x - at) / (d * 2.2 * fast));
        }
        return e;
      };
      c.add(roll.shape((t) => env(t, 1)), 1.5);
      c.add(body.shape((t) => env(t, 0.45)), 0.9);
      c.reverb(0.35, 0.95, 4, 0.2);
    },
  },
  ocean: {
    seconds: 44,
    level: -24,
    make(c) {
      const { rng } = c;
      const layer = (period: number, offset: number, pan: number) => {
        const v = Array.from({ length: 12 }, () => [rng.range(0.6, 1), rng.range(-0.8, 0.8)]);
        const env = (t: number) => {
          let e = 0;
          for (let k = 0; k < v.length; k++) {
            const x = t - (offset + k * period + v[k][1]);
            if (x > -4 && x < 0) e += v[k][0] * Math.pow((x + 4) / 4, 3);
            else if (x >= 0) e += v[k][0] * Math.exp(-x / 1.9);
          }
          return e;
        };
        const foam = c.sub().noise('pink', 0.7);
        foam.sweep('lowpass', (t) => 380 + 5200 * Math.pow(Math.min(1, env(t)), 1.6), 0.6);
        foam.filter('highpass', 160);
        foam.shape(
          (t) => (0.05 + env(t)) * (1 - pan),
          (t) => (0.05 + env(t - 0.25)) * (1 + pan),
        );
        c.add(foam);
      };
      layer(9.2, 3.5, -0.3);
      layer(11.3, 8, 0.35);
      c.add(c.sub().noise('brown', 0.16).filter('lowpass', 240));
    },
  },
  river: {
    seconds: 24,
    level: -26,
    make(c) {
      const { rng, sr } = c;
      for (const [f, q, g] of [
        [420, 1.2, 0.8],
        [900, 1.4, 0.7],
        [1900, 1.2, 0.5],
        [3600, 0.9, 0.35],
      ]) {
        const d = drift(rng, 4.5, 40);
        const a = drift(rng, 7, 40);
        const b = drift(rng, 7, 40);
        c.add(
          c.sub()
            .noise('pink', g)
            .sweep('bandpass', (t) => f * (0.75 + 0.5 * d(t)), q)
            .shape((t) => 0.45 + 0.9 * a(t), (t) => 0.45 + 0.9 * b(t)),
        );
      }
      // Bubbles: tiny rising sine blips.
      poisson(c, 62, (t) => {
        const f = 330 * Math.pow(5.5, rng.next());
        const len = rng.range(0.014, 0.055);
        let ph = 0;
        const m = len * sr;
        c.put(t, len, rng.bi() * 0.8, 0.12 * Math.pow(rng.next(), 2.2), (i) => {
          const x = i / m;
          ph += (TAU * f * (1 + 0.55 * x)) / sr;
          return Math.sin(ph) * Math.sin(Math.PI * Math.sqrt(x));
        });
      });
    },
  },
  forest: {
    seconds: 40,
    level: -29,
    make(c) {
      const { rng } = c;
      const g = drift(rng, 0.22, 60);
      const h = drift(rng, 0.22, 60);
      c.noise('pink', 0.5).filter('bandpass', 520, 0.5).shape((t) => 0.3 + g(t), (t) => 0.3 + h(t));
      const leaf = drift(rng, 5, 60);
      c.add(
        c.sub().noise('white', 0.16).filter('bandpass', 4300, 0.6)
          .shape((t) => g(t) * g(t) * (0.4 + leaf(t)), (t) => h(t) * h(t) * (0.4 + leaf(t + 0.3))),
      );
      const b = c.sub();
      birdsong(b, 0.55, 0.05);
      b.filter('lowpass', 5200).reverb(0.9, 0.8, 2.4, 0.4, 0.45);
      c.add(b);
    },
  },
  birds: {
    seconds: 40,
    level: -29,
    make(c) {
      birdsong(c, 1.35, 0.16);
      c.reverb(0.45, 0.6, 1.7, 0.5, 0.9);
      const d = drift(c.rng, 0.2, 60);
      c.add(c.sub().noise('pink', 0.06).filter('bandpass', 700, 0.4).shape((t) => 0.5 + d(t)));
    },
  },
  wind: {
    seconds: 40,
    level: -26,
    make(c) {
      const { rng } = c;
      for (const [f, q, g] of [
        [230, 0.9, 1.1],
        [520, 2.6, 0.55],
        [1050, 4.5, 0.16],
      ]) {
        const s = drift(rng, 0.3, 60);
        const j = drift(rng, 1.7, 60);
        c.add(
          c.sub()
            .noise('pink', g)
            .sweep('bandpass', (t) => f * (0.55 + 0.8 * s(t) + 0.15 * j(t)), q)
            .shape(
              (t) => 0.12 + Math.pow(s(t), 1.7) * (0.75 + 0.4 * j(t)),
              (t) => 0.12 + Math.pow(s(Math.max(0, t - 0.35)), 1.7) * (0.75 + 0.4 * j(t + 0.5)),
            ),
        );
      }
    },
  },
  peaceful: {
    seconds: 44,
    level: -28,
    make(c) {
      const { rng, sr } = c;
      const notes = [110, 164.81, 220, 329.63, 440, 659.25];
      notes.forEach((f, k) => {
        for (let v = 0; v < 3; v++) {
          const e = drift(rng, 0.14, 70);
          const w = (TAU * f * (1 + rng.bi() * 0.0022)) / sr;
          const pan = ((rng.bi() * 0.9 + 1) * Math.PI) / 4;
          const gl = Math.cos(pan);
          const gr = Math.sin(pan);
          const g = 0.16 / (1 + k * 0.45);
          const k1 = 2 * Math.cos(w);
          const k2 = 2 * Math.cos(2 * w);
          let a1 = Math.sin(rng.next() * TAU);
          let a2 = Math.sin(Math.asin(a1) - w);
          let b1 = 0;
          let b2 = -Math.sin(2 * w);
          for (let i = 0; i + 64 <= c.n; i += 64) {
            const g0 = g * Math.pow(e(i / sr), 1.6);
            const g1 = g * Math.pow(e((i + 64) / sr), 1.6);
            for (let j = 0; j < 64; j++) {
              const x = k1 * a1 - a2;
              a2 = a1;
              a1 = x;
              const y = k2 * b1 - b2;
              b2 = b1;
              b1 = y;
              const o = (x + 0.18 * y) * (g0 + ((g1 - g0) * j) / 64);
              c.L[i + j] += o * gl;
              c.R[i + j] += o * gr;
            }
          }
        }
      });
      const a = drift(rng, 0.2, 70);
      c.add(c.sub().noise('pink', 0.1).filter('bandpass', 900, 0.5).shape((t) => a(t)));
      c.reverb(0.9, 0.95, 6, 0.4, 0.5);
    },
  },
  meditation: {
    seconds: 48,
    level: -27,
    make(c) {
      const hits: [number, number, number, number][] = [
        [1, 174.6, -0.25, 1],
        [12.5, 261.6, 0.35, 0.6],
        [21, 174.6, -0.1, 0.85],
        [30, 220, 0.25, 0.65],
        [37.5, 349.2, -0.4, 0.4],
      ];
      for (const [t, f, p, g] of hits) strike(c, t, f, BOWL, p, 0.22 * g, 0.018, 0.9);
      c.add(c.sub().noise('brown', 0.05).filter('lowpass', 300));
      c.reverb(0.6, 0.9, 5, 0.4, 0.8);
    },
  },
  chimes: {
    seconds: 40,
    level: -30,
    make(c) {
      const { rng } = c;
      const tubes = [523.25, 587.33, 698.46, 783.99, 880, 1046.5].map((f, i) => ({ f, p: -0.7 + i * 0.28 }));
      let t = 0.8;
      while (t < 38) {
        const k = 1 + Math.floor(rng.next() * 5);
        for (let j = 0; j < k; j++) {
          const u = rng.pick(tubes);
          strike(c, t, u.f, TUBE, u.p, rng.range(0.05, 0.16), 0.002);
          t += rng.range(0.09, 0.5);
        }
        t += rng.range(1.2, 4);
      }
      c.reverb(0.5, 0.7, 3, 0.55, 0.85);
      const d = drift(rng, 0.25, 60);
      c.add(c.sub().noise('pink', 0.035).filter('bandpass', 500, 0.6).shape((x) => d(x)));
    },
  },
  night: {
    seconds: 32,
    level: -31,
    make(c) {
      const { rng, sr } = c;
      const end = c.n / sr;
      for (let k = 0; k < 7; k++) {
        const f = rng.range(3900, 5100);
        const pan = rng.bi() * 0.95;
        const g = 0.05 * Math.pow(rng.range(0.3, 1), 1.5);
        const rate = rng.range(24, 32);
        const pulses = 3 + Math.floor(rng.next() * 3);
        const gap = rng.range(0.32, 0.7);
        let t = rng.range(0, 1);
        while (t < end - 0.5) {
          for (let p = 0; p < pulses; p++) {
            const len = 0.62 / rate;
            const m = len * sr;
            c.put(t + p / rate, len, pan, g, cricket(f / sr, m));
          }
          t += pulses / rate + gap * rng.range(0.9, 1.12);
          if (rng.next() < 0.03) t += rng.range(1, 4);
        }
      }
      c.reverb(0.35, 0.7, 1.6, 0.6, 0.9);
      const d = drift(rng, 0.15, 60);
      c.add(c.sub().noise('pink', 0.075).filter('lowpass', 700).shape((t) => 0.5 + d(t)));
    },
  },
  fireplace: {
    seconds: 32,
    level: -26,
    make(c) {
      const { rng, sr } = c;
      const f = drift(rng, 6, 50);
      const s = drift(rng, 0.6, 50);
      c.noise('brown', 1.2).filter('bandpass', 130, 0.5).shape((t) => 0.35 + 0.4 * f(t) + 0.4 * s(t));
      c.add(c.sub().noise('pink', 0.1).filter('highpass', 1800).shape((t) => 0.25 + 0.5 * s(t) * f(t)));
      const pop = (t: number, g: number) => {
        const tone = rng.range(900, 4200);
        const tau = rng.range(0.0012, 0.007);
        const bp = new Svf(sr).set('bandpass', tone, 1.1);
        c.put(t, tau * 9, rng.bi() * 0.6, g, (i) => bp.tick(rng.bi()) * Math.exp(-i / (tau * sr)));
      };
      poisson(c, 9, (t) => pop(t, 0.9 * Math.pow(rng.next(), 3) + 0.05));
      poisson(c, 0.55, (t) => {
        const k = 3 + Math.floor(rng.next() * 9);
        let u = t;
        for (let j = 0; j < k; j++) {
          pop(u, rng.range(0.25, 1.5));
          u += rng.range(0.008, 0.09);
          if (u > c.n / sr - 0.1) break;
        }
      });
      c.reverb(0.12, 0.2, 0.5, 0.4);
    },
  },
  white: { seconds: 14, level: -27, make: (c) => void c.noise('white', 0.6) },
  pink: { seconds: 14, level: -26, make: (c) => void c.noise('pink', 0.6) },
  brown: { seconds: 18, level: -23, make: (c) => void c.noise('brown', 0.7).filter('highpass', 24) },
  cafe: {
    seconds: 32,
    level: -28,
    make(c) {
      const { rng, sr } = c;
      const end = c.n / sr;
      const vowels = [
        [710, 1100, 2450],
        [560, 1700, 2500],
        [380, 2050, 2700],
        [480, 860, 2400],
        [330, 900, 2250],
        [610, 1250, 2500],
      ];
      const block = 64;
      // Twelve talkers: glottal pulses through moving formants, never words.
      for (let v = 0; v < 12; v++) {
        const f0 = v % 2 ? rng.range(95, 140) : rng.range(165, 235);
        const pan = rng.bi() * 0.9;
        const gl = Math.cos(((pan + 1) * Math.PI) / 4);
        const gr = Math.sin(((pan + 1) * Math.PI) / 4);
        const level = 0.5 * Math.pow(rng.range(0.35, 1), 1.6);
        const F = [new Svf(sr), new Svf(sr), new Svf(sr)];
        const form = [...rng.pick(vowels)];
        let want = rng.pick(vowels);
        let ph = 0;
        let amp = 0;
        let ampTo = 0;
        let next = rng.range(0, 3);
        let left = 0;
        let pitch = f0;
        let pitchTo = f0;
        for (let i = 0; i < c.n; i += block) {
          const t = i / sr;
          if (t >= next) {
            if (left <= 0) {
              left = 4 + Math.floor(rng.next() * 16);
              pitchTo = f0 * rng.range(1.05, 1.3);
            }
            left--;
            want = rng.pick(vowels);
            if (left === 0) {
              ampTo = 0;
              next = t + rng.range(0.5, 4.5);
            } else {
              ampTo = rng.next() < 0.18 ? 0.05 : rng.range(0.45, 1);
              next = t + rng.range(0.09, 0.24);
              pitchTo = pitchTo * rng.range(0.9, 1.06);
            }
          }
          if (ampTo === 0 && amp < 1e-4) continue;
          for (let k = 0; k < 3; k++) {
            form[k] += (want[k] - form[k]) * 0.045;
            F[k].set('bandpass', form[k], 6 + k * 2);
          }
          pitch += (clamp(pitchTo, f0 * 0.75, f0 * 1.45) - pitch) * 0.02;
          const inc = pitch / sr;
          const m = Math.min(block, c.n - i);
          for (let j = 0; j < m; j++) {
            amp += (ampTo - amp) * 0.0011;
            ph += inc;
            if (ph >= 1) ph -= 1;
            const src = (1 - 2 * ph) * (1 - ph) + rng.bi() * 0.12;
            const y = (F[0].tick(src) + 0.5 * F[1].tick(src) + 0.2 * F[2].tick(src)) * amp * level;
            c.L[i + j] += y * gl;
            c.R[i + j] += y * gr;
          }
        }
      }
      c.filter('lowpass', 2100, 0.6).filter('highpass', 170).reverb(0.75, 0.45, 1.1, 0.35, 0.5);
      const cups = c.sub();
      poisson(cups, 0.42, (t) => {
        const f = rng.range(1900, 3800);
        const p = rng.bi() * 0.8;
        const k = 1 + Math.floor(rng.next() * 3);
        for (let j = 0; j < k; j++) {
          const at = t + j * rng.range(0.07, 0.16);
          if (at < end - 0.5)
            strike(cups, at, f * rng.range(0.97, 1.03), [[1, 1, 0.07], [1.52, 0.6, 0.05], [2.67, 0.4, 0.03]], p, rng.range(0.02, 0.09), 0.0006);
        }
      });
      c.add(cups.reverb(0.5, 0.45, 1, 0.5, 0.7), 1.4);
      c.add(c.sub().noise('pink', 0.05).filter('lowpass', 900));
    },
  },
  city: {
    seconds: 48,
    level: -28,
    make(c) {
      const { rng, sr } = c;
      const end = c.n / sr;
      const d = drift(rng, 0.15, 70);
      c.noise('brown', 0.55).filter('lowpass', 210).shape((t) => 0.7 + 0.4 * d(t));
      c.add(c.sub().noise('pink', 0.2).filter('bandpass', 620, 0.4));
      // Cars pass from one side to the other.
      for (let k = 0; k < 9; k++) {
        const at = 2 + k * 4.9 + rng.bi() * 1.2;
        const w = rng.range(1.4, 2.8);
        const dir = rng.next() < 0.5 ? -1 : 1;
        const g = rng.range(0.25, 0.7);
        const bell = (t: number) => Math.exp(-Math.pow((t - at) / w, 2));
        const pan = (t: number) => clamp((dir * (t - at)) / (2 * w), -1, 1);
        // Only the audible stretch around the pass is rendered.
        const from = Math.max(0, at - 2.6 * w);
        const seg = new Canvas(sr, Math.min(5.2 * w, end - from), rng)
          .noise('pink', g * 1.3)
          .sweep('lowpass', (t) => 300 + 1300 * bell(from + t), 0.6)
          .shape(
            (t) => bell(from + t) * (1 - 0.6 * pan(from + t)),
            (t) => bell(from + t) * (1 + 0.6 * pan(from + t)),
          );
        const s0 = Math.floor(from * sr);
        for (let i = 0; i < seg.n && s0 + i < c.n; i++) {
          c.L[s0 + i] += seg.L[i];
          c.R[s0 + i] += seg.R[i];
        }
      }
      const horn = c.sub();
      for (const [t, f] of [[13.5, 392], [31.2, 440]] as const) {
        const len = 0.5;
        horn.put(t, len, 0.5, 0.025, (i) => {
          const x = i / (len * sr);
          const s = Math.sin((TAU * f * i) / sr) + Math.sin((TAU * f * 1.26 * i) / sr);
          return Math.tanh(1.5 * s) * Math.min(1, x * 12) * Math.min(1, (1 - x) * 8);
        });
      }
      c.add(horn.filter('lowpass', 1100).reverb(1.2, 0.9, 2.6, 0.2, 0.2));
    },
  },
  train: {
    seconds: 34.5,
    level: -25,
    make(c) {
      const { rng, sr } = c;
      const d = drift(rng, 0.8, 50);
      c.noise('brown', 0.8).filter('lowpass', 170).shape((t) => 0.7 + 0.4 * d(t));
      const e = drift(rng, 3, 50);
      c.add(c.sub().noise('pink', 0.3).filter('bandpass', 480, 0.6).shape((t) => 0.6 + 0.5 * e(t)));
      const thump = (t: number, g: number, pan: number) => {
        const bp = new Svf(sr).set('bandpass', rng.range(300, 380), 1.8);
        const hi = new Svf(sr).set('bandpass', rng.range(1300, 1700), 2.4);
        c.put(t, 0.22, pan, g, (i) => {
          const x = i / sr;
          const n = rng.bi();
          return (
            bp.tick(n) * 1.3 * Math.exp(-x / 0.028) +
            hi.tick(n) * 0.4 * Math.exp(-x / 0.012) +
            0.55 * Math.sin(TAU * 64 * x) * Math.exp(-x / 0.05) * Math.min(1, x / 0.002)
          );
        });
      };
      for (let t = 0.2; t < 33.8; t += 1.38) {
        const g = rng.range(0.42, 0.56);
        thump(t, g, -0.3);
        thump(t + 0.15, g * 0.85, -0.2);
        thump(t + 0.56, g * 0.6, 0.3);
        thump(t + 0.71, g * 0.5, 0.35);
      }
      c.filter('lowpass', 2300).reverb(0.18, 0.3, 0.7, 0.3);
    },
  },
  windowRain: {
    seconds: 28,
    level: -27,
    make(c) {
      const { rng, sr } = c;
      const s = drift(rng, 0.3, 45);
      c.noise('pink', 0.42).filter('lowpass', 950).filter('highpass', 130).shape((t) => 0.75 + 0.45 * s(t));
      // Taps on glass: a knock of the pane plus a bright click.
      poisson(c, 34, (t) => {
        const g = 0.32 * (0.1 + Math.pow(rng.next(), 4));
        const f = rng.range(620, 1500);
        const tau = rng.range(0.004, 0.011);
        c.put(t, tau * 7, rng.bi() * 0.75, g, (i) => {
          const x = i / sr;
          return (
            (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 2.34 * x)) * Math.exp(-x / tau) +
            rng.bi() * 0.5 * Math.exp(-x / 0.0012)
          );
        });
      });
      drops(c, 70, 1800, 4200, 3, 0.1);
      c.reverb(0.16, 0.25, 0.6, 0.35);
    },
  },
};

const FADE = 2.5;

export function renderAmbient(id: AmbientId, sampleRate: number): Stereo {
  const gen = GEN[id];
  const seed = [...id].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
  // Render past the end, then fold the overhang into the start with equal power.
  const c = new Canvas(sampleRate, gen.seconds + FADE, new Rng(seed));
  gen.make(c);
  const n = Math.round(gen.seconds * sampleRate);
  const x = c.n - n;
  for (const ch of [c.L, c.R]) {
    for (let i = 0; i < x; i++) {
      const p = (i / x) * (Math.PI / 2);
      ch[i] = ch[i] * Math.sin(p) + ch[n + i] * Math.cos(p);
    }
  }
  const L = c.L.slice(0, n);
  const R = c.R.slice(0, n);
  let e = 0;
  let pk = 0;
  for (let i = 0; i < n; i++) {
    e += L[i] * L[i] + R[i] * R[i];
    pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  }
  // Common loudness, with peaks held under -3 dBFS at full volume.
  const g = Math.min(dbToGain(gen.level + 9) / Math.sqrt(e / (2 * n) + 1e-12), 0.7 / (pk + 1e-9));
  for (let i = 0; i < n; i++) {
    L[i] *= g;
    R[i] *= g;
  }
  return { L, R };
}

/** An original 34-second loop, so the studio can be tried without a file. */
export function renderDemo(sampleRate: number): Stereo {
  const rng = new Rng(2024);
  const bpm = 84;
  const beat = 60 / bpm;
  const bars = 12;
  const c = new Canvas(sampleRate, bars * 4 * beat + 2.2, rng);
  const sr = sampleRate;
  const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
  const chords = [
    [50, [65, 69, 72, 76]],
    [55, [65, 69, 71, 76]],
    [48, [64, 67, 71, 74]],
    [57, [64, 67, 72, 74]],
  ] as const;

  const keys = c.sub();
  const ep = (t: number, m: number, len: number, g: number, pan: number) => {
    const w = (TAU * hz(m)) / sr;
    let trem = 1;
    keys.put(t, len + 0.35, pan, g, (i) => {
      const x = i / sr;
      if ((i & 31) === 0) trem = 1 + 0.12 * Math.sin(TAU * 4.6 * x);
      const env = Math.min(1, x / 0.004) * Math.exp(-x / 1.5) * (x > len ? Math.exp(-(x - len) / 0.07) : 1);
      const mod = Math.sin(w * i * 1.001) * 1.3 * Math.exp(-x / 0.5) + (x < 0.35 ? 0.25 * Math.sin(w * 14 * i) * Math.exp(-x / 0.05) : 0);
      return Math.sin(w * i + mod) * env * trem;
    });
  };
  const drums = c.sub();
  const kick = (t: number, g: number) =>
    drums.put(t, 0.34, 0, g, (i) => {
      const x = i / sr;
      return Math.sin(TAU * (47 * x + 5.2 * (1 - Math.exp(-x / 0.028)))) * Math.exp(-x / 0.11);
    });
  const snare = (t: number, g: number) => {
    const bp = new Svf(sr).set('bandpass', 2300, 0.6);
    drums.put(t, 0.26, 0.08, g, (i) => {
      const x = i / sr;
      return bp.tick(rng.bi()) * 1.5 * Math.exp(-x / 0.06) + 0.45 * Math.sin(TAU * 188 * x) * Math.exp(-x / 0.045);
    });
  };
  const hat = (t: number, g: number, tau: number) => {
    const hp = new Svf(sr).set('highpass', 7200, 0.8);
    drums.put(t, tau * 7, -0.25, g, (i) => hp.tick(rng.bi()) * Math.exp(-i / (tau * sr)));
  };
  const bass = c.sub();
  const melody = [76, 74, 72, 69, 72, 74, 76, 79, 81, 79, 76, 74, 72, 74, 69, 67];

  for (let b = 0; b < bars; b++) {
    const t0 = b * 4 * beat;
    const [root, notes] = chords[b % 4];
    for (const [at, len] of [[0, 1.4], [1.5, 1.1], [3, 0.8]])
      notes.forEach((m, k) => ep(t0 + at * beat + k * 0.011, m, len * beat, 0.13, -0.45 + k * 0.3));
    for (const [at, len, oct] of [[0, 1.3, 0], [1.5, 0.45, 0], [2.5, 1, 0], [3.5, 0.4, 12]]) {
      const w = (TAU * hz(root - 12 + oct)) / sr;
      bass.put(t0 + at * beat, len * beat + 0.06, 0, 0.34, (i) => {
        const x = i / sr;
        const rel = x > len * beat ? Math.exp(-(x - len * beat) / 0.015) : 1;
        return (Math.sin(w * i) + 0.28 * Math.sin(2 * w * i)) * Math.min(1, x / 0.008) * Math.exp(-x / 1.4) * rel;
      });
    }
    if (b >= 2) {
      kick(t0, 0.8);
      kick(t0 + 1.75 * beat, 0.5);
      kick(t0 + 2.5 * beat, 0.72);
      snare(t0 + beat, 0.42);
      snare(t0 + 3 * beat, 0.45);
      for (let e = 0; e < 8; e++)
        hat(t0 + (e / 2 + (e % 2 ? 0.07 : 0)) * beat, e % 2 ? 0.07 : 0.12, e === 7 ? 0.07 : 0.022);
    }
    if (b >= 4 && b % 2 === 0)
      for (let k = 0; k < 4; k++)
        ep(t0 + (0.5 + k * 1.5) * beat, melody[(b * 2 + k) % melody.length], 1.2 * beat, 0.13, 0.3);
  }
  c.add(keys.reverb(0.16, 0.5, 1.6, 0.5));
  c.add(bass);
  c.add(drums);
  let pk = 0;
  for (let i = 0; i < c.n; i++) pk = Math.max(pk, Math.abs(c.L[i]), Math.abs(c.R[i]));
  for (let i = 0; i < c.n; i++) {
    const end = Math.min(1, (c.n - i) / (sr * 1.2));
    c.L[i] *= (0.86 / pk) * end;
    c.R[i] *= (0.86 / pk) * end;
  }
  return { L: c.L, R: c.R };
}
