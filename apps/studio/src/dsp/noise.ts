import { Brown, Pink, Rng, TAU } from './math.ts';
import { Svf } from './svf.ts';

/** Vinyl crackle, vinyl surface noise, tape hiss and room tone, made on the fly. */
export class LofiNoise {
  private readonly rng = new Rng(0x51ed);
  private readonly sr: number;
  private readonly tick1: Svf;
  private readonly tick2: Svf;
  private readonly popF: Svf;
  private readonly surf: Svf;
  private readonly rumble: Svf;
  private readonly hissHp: Svf;
  private readonly hissTop: Svf;
  private readonly room: Svf;
  private readonly pinkL = new Pink();
  private readonly pinkR = new Pink();
  private readonly brownL = new Brown();
  private readonly brownR = new Brown();
  private readonly roomL = new Pink();
  private readonly roomR = new Pink();
  private rot = 0;
  private readonly a = new Float32Array(256);
  private readonly b = new Float32Array(256);

  constructor(sampleRate: number) {
    this.sr = sampleRate;
    this.tick1 = new Svf(sampleRate).set('bandpass', 3100, 1.6);
    this.tick2 = new Svf(sampleRate).set('bandpass', 5600, 2.2);
    this.popF = new Svf(sampleRate).set('bandpass', 900, 1.1);
    this.surf = new Svf(sampleRate).set('bandpass', 2400, 0.35);
    this.rumble = new Svf(sampleRate).set('lowpass', 95, 0.7);
    this.hissHp = new Svf(sampleRate).set('highpass', 2200, 0.6);
    this.hissTop = new Svf(sampleRate).set('highshelf', 7000, 0.6, 5);
    this.room = new Svf(sampleRate).set('lowpass', 620, 0.6);
  }

  private add(L: Float32Array, R: Float32Array, n: number, g: number) {
    for (let i = 0; i < n; i++) {
      L[i] += this.a[i] * g;
      R[i] += this.b[i] * g;
    }
  }

  process(
    L: Float32Array,
    R: Float32Array,
    n: number,
    crackle: number,
    vinyl: number,
    hiss: number,
    room: number,
  ) {
    const { rng, a, b, sr } = this;
    const EPS = 0.002;
    if (crackle > EPS) {
      // Density and level both follow the slider.
      const small = (5 + 34 * crackle) / sr;
      const mid = (1.2 + 5 * crackle) / sr;
      const big = (0.15 + 0.55 * crackle) / sr;
      const run = (f: Svf, prob: number, level: number, scale: number) => {
        for (let i = 0; i < n; i++) {
          a[i] = b[i] = 0;
          if (rng.next() < prob) {
            const amp = (0.15 + Math.pow(rng.next(), 3)) * level * (rng.next() < 0.5 ? -1 : 1);
            const pan = rng.next();
            a[i] = amp * (1 - pan * 0.8);
            b[i] = amp * (0.2 + pan * 0.8);
          }
        }
        f.process(a, b, n);
        this.add(L, R, n, scale);
      };
      const g = 0.25 + 0.75 * crackle;
      run(this.tick2, small, 1, 1.0 * g);
      run(this.tick1, mid, 1, 1.7 * g);
      run(this.popF, big, 1, 3.2 * g);
    }
    if (vinyl > EPS) {
      this.rot = (this.rot + ((33.333 / 60) * n) / sr) % 1;
      const wob = 1 + 0.35 * Math.sin(TAU * this.rot) + 0.12 * Math.sin(TAU * 3 * this.rot);
      for (let i = 0; i < n; i++) {
        a[i] = this.pinkL.next(rng.bi());
        b[i] = this.pinkR.next(rng.bi());
      }
      this.surf.process(a, b, n);
      this.add(L, R, n, 0.085 * vinyl * wob);
      for (let i = 0; i < n; i++) {
        a[i] = this.brownL.next(rng.bi());
        b[i] = this.brownR.next(rng.bi());
      }
      this.rumble.process(a, b, n);
      this.add(L, R, n, 0.14 * vinyl * (2 - wob));
    }
    if (hiss > EPS) {
      for (let i = 0; i < n; i++) {
        a[i] = rng.bi();
        b[i] = rng.bi();
      }
      this.hissHp.process(a, b, n);
      this.hissTop.process(a, b, n);
      this.add(L, R, n, 0.028 * hiss);
    }
    if (room > EPS) {
      for (let i = 0; i < n; i++) {
        a[i] = this.roomL.next(rng.bi());
        b[i] = this.roomR.next(rng.bi());
      }
      this.room.process(a, b, n);
      this.add(L, R, n, 0.2 * room);
    }
  }
}
