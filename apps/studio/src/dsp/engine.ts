/**
 * The whole studio as one object. The AudioWorklet runs it for live playback
 * and the export worker runs it for rendering, so both make the same sound.
 */
import { ColorChain, Echo, Limiter } from './effects.ts';
import { clamp, dbToGain } from './math.ts';
import { LofiNoise } from './noise.ts';
import {
  BASS_FREQ,
  EQ_BANDS,
  HP_OFF,
  LP_OFF,
  NEUTRAL,
  PARAM_KEYS,
  TREBLE_FREQ,
  type EngineParams,
  type ParamKey,
} from './params.ts';
import { Reverb } from './reverb.ts';
import { TrackSource } from './source.ts';
import { Svf } from './svf.ts';

export const BLOCK = 64;

export interface AmbientState {
  volume: number;
  loop: boolean;
  /** Part of the mix: follows the transport and is exported. */
  inMix: boolean;
  /** Being previewed on its own, whether or not the track is playing. */
  audition: boolean;
}

interface AmbientSlot extends AmbientState {
  L: Float32Array | null;
  R: Float32Array | null;
  pos: number;
  gain: number;
}

const GLIDE: Partial<Record<ParamKey, number>> = { echoTime: 0.14, reverbSize: 0.2 };

export class StudioEngine {
  readonly sampleRate: number;
  private readonly src: TrackSource;
  private readonly dry: TrackSource;
  private readonly color: ColorChain;
  private readonly hp: Svf;
  private readonly bass: Svf;
  private readonly bands: Svf[];
  private readonly treble: Svf;
  private readonly lp: Svf;
  private readonly echo: Echo;
  private readonly reverb: Reverb;
  private readonly noise: LofiNoise;
  private readonly limiter: Limiter;

  private readonly target: EngineParams = { ...NEUTRAL };
  private readonly cur: EngineParams = { ...NEUTRAL };
  private readonly coef = {} as Record<ParamKey, number>;
  private readonly ambient = new Map<string, AmbientSlot>();

  playing = false;
  /** True once the track has run to its end without repeat. */
  ended = false;
  repeat = false;
  private bypass = false;
  private wet = 1;
  private trackGain = 0;
  private bedGain = 0;
  private fresh = true;
  /** Previews that played through once and stopped; the host drains this. */
  finished: string[] = [];

  private readonly L = new Float32Array(BLOCK);
  private readonly R = new Float32Array(BLOCK);
  private readonly dl = new Float32Array(BLOCK);
  private readonly dr = new Float32Array(BLOCK);
  private readonly wl = new Float32Array(BLOCK);
  private readonly wr = new Float32Array(BLOCK);
  private quiet = 0;
  private reverbOn = false;
  peak = 0;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
    this.src = new TrackSource(sampleRate);
    this.dry = new TrackSource(sampleRate);
    this.color = new ColorChain(sampleRate);
    this.hp = new Svf(sampleRate);
    this.bass = new Svf(sampleRate);
    this.bands = EQ_BANDS.map(() => new Svf(sampleRate));
    this.treble = new Svf(sampleRate);
    this.lp = new Svf(sampleRate);
    this.echo = new Echo(sampleRate);
    this.reverb = new Reverb(sampleRate);
    this.noise = new LofiNoise(sampleRate);
    this.limiter = new Limiter(sampleRate);
    for (const k of PARAM_KEYS)
      this.coef[k] = 1 - Math.exp(-BLOCK / ((GLIDE[k] ?? 0.03) * sampleRate));
  }

  // --- control -------------------------------------------------------------

  setTrack(L: Float32Array, R: Float32Array) {
    this.src.setTrack(L, R);
    this.dry.setTrack(L, R);
    this.playing = false;
    this.ended = false;
    this.trackGain = 0;
    this.reverb.clear();
  }

  setParams(p: EngineParams) {
    Object.assign(this.target, p);
    if (this.fresh) this.snap();
  }

  /** Jump to the target values instead of gliding. */
  snap() {
    Object.assign(this.cur, this.target);
    this.src.prime(this.cur.speed, this.cur.pitchFactor);
    this.fresh = false;
  }

  setBypass(on: boolean) {
    if (on === this.bypass) return;
    if (on && this.wet >= 1) this.dry.seek(this.src.pos, true);
    if (!on && this.wet <= 0) {
      this.cur.speed = this.target.speed;
      this.cur.pitchFactor = this.target.pitchFactor;
      this.src.seek(this.dry.pos, true);
      this.src.prime(this.cur.speed, this.cur.pitchFactor);
    }
    this.bypass = on;
  }

  setAmbientData(id: string, L: Float32Array, R: Float32Array) {
    const s = this.slot(id);
    s.L = L;
    s.R = R;
    s.pos = 0;
  }

  setAmbientState(id: string, st: AmbientState) {
    const s = this.slot(id);
    const wasOn = s.inMix || s.audition;
    const restart = (st.audition && !s.audition) || (st.inMix && !s.inMix && !s.audition);
    Object.assign(s, st);
    if (!wasOn || (restart && !st.loop)) s.pos = 0;
  }

  private slot(id: string): AmbientSlot {
    let s = this.ambient.get(id);
    if (!s) {
      s = { L: null, R: null, pos: 0, gain: 0, volume: 0.5, loop: true, inMix: false, audition: false };
      this.ambient.set(id, s);
    }
    return s;
  }

  play() {
    if (this.src.length === 0) return;
    if (this.ended || this.position >= this.src.length - 1) this.seek(0);
    if (this.position < 1) {
      // From the top: no fade, so the first transient survives.
      this.trackGain = 1;
      for (const s of this.ambient.values()) if (!s.loop && !s.audition) s.pos = 0;
    }
    this.ended = false;
    this.playing = true;
  }

  pause() {
    this.playing = false;
  }

  stop() {
    this.playing = false;
    this.ended = false;
    this.stopPending = true;
  }
  private stopPending = false;

  seek(sample: number) {
    const at = clamp(sample, 0, Math.max(0, this.src.length - 1));
    const hard = this.trackGain === 0;
    this.stopPending = false;
    this.ended = false;
    this.src.seek(at, hard);
    this.dry.seek(at, hard);
  }

  get position(): number {
    return clamp(this.bypass ? this.dry.pos : this.src.pos, 0, this.src.length);
  }

  get gainReduction(): number {
    return this.limiter.reduction;
  }

  // --- audio ---------------------------------------------------------------

  /** Render n frames; n must be a multiple of BLOCK. */
  process(outL: Float32Array, outR: Float32Array, n: number) {
    this.peak = 0;
    for (let o = 0; o < n; o += BLOCK) this.block(outL, outR, o);
  }

  private block(outL: Float32Array, outR: Float32Array, o: number) {
    const n = BLOCK;
    const { L, R, dl, dr, wl, wr, cur, target, coef } = this;
    const sr = this.sampleRate;

    let anyAudition = false;
    for (const s of this.ambient.values())
      if (s.audition || s.gain > 1e-5) {
        anyAudition = true;
        break;
      }
    if (!this.playing && this.trackGain === 0) {
      if (this.stopPending) {
        this.stopPending = false;
        this.src.seek(0, true);
        this.dry.seek(0, true);
      }
      if (!anyAudition && this.quiet > sr) {
        // Fully idle: settle parameters and skip the work.
        Object.assign(cur, target);
        outL.fill(0, o, o + n);
        outR.fill(0, o, o + n);
        return;
      }
    }

    for (const k of PARAM_KEYS) {
      const d = target[k] - cur[k];
      if (d !== 0) cur[k] = Math.abs(d) < 1e-5 ? target[k] : cur[k] + d * coef[k];
    }

    // Transport: short linear fades so play, pause and stop never click.
    const g0 = this.trackGain;
    const g1 = clamp(g0 + (this.playing ? 1 : -1) * (n / 640), 0, 1);
    this.trackGain = g1;
    const w0 = this.wet;
    const w1 = clamp(w0 + (this.bypass ? -1 : 1) * (n / 1536), 0, 1);
    this.wet = w1;

    const audible = g0 > 0 || g1 > 0;
    if (audible && (w0 > 0 || w1 > 0)) this.src.render(L, R, n, cur.speed, cur.pitchFactor);
    else {
      L.fill(0);
      R.fill(0);
    }
    if (audible && (w0 < 1 || w1 < 1)) this.dry.render(dl, dr, n, 1, 1);
    else {
      dl.fill(0);
      dr.fill(0);
    }
    for (let i = 0; i < n; i++) {
      const g = g0 + ((g1 - g0) * i) / n;
      const w = w0 + ((w1 - w0) * i) / n;
      L[i] *= g * w;
      R[i] *= g * w;
      dl[i] *= g * (1 - w);
      dr[i] *= g * (1 - w);
    }

    if (this.playing && this.position >= this.src.length) {
      if (this.repeat) {
        this.src.seek(0);
        this.dry.seek(0);
      } else {
        this.playing = false;
        this.ended = true;
      }
    }

    // Colour and EQ
    this.color.process(L, R, n, cur);
    if (cur.highpass > HP_OFF + 0.5) this.hp.set('highpass', cur.highpass).process(L, R, n);
    if (Math.abs(cur.bass) > 0.01) this.bass.set('lowshelf', BASS_FREQ, 0.75, cur.bass).process(L, R, n);
    for (let b = 0; b < EQ_BANDS.length; b++) {
      const g = cur[`eq${b}` as ParamKey];
      if (Math.abs(g) > 0.01) this.bands[b].set('bell', EQ_BANDS[b].freq, EQ_BANDS[b].q, g).process(L, R, n);
    }
    if (Math.abs(cur.treble) > 0.01)
      this.treble.set('highshelf', TREBLE_FREQ, 0.7, cur.treble).process(L, R, n);
    if (cur.lowpass < LP_OFF - 100) this.lp.set('lowpass', cur.lowpass).process(L, R, n);
    else this.lp.idle(L, R, n);

    if (Math.abs(cur.width - 1) > 0.002) {
      // Mild level compensation keeps very wide settings from getting louder.
      const comp = cur.width > 1 ? 1 / Math.sqrt(0.5 + 0.5 * cur.width) : 1;
      for (let i = 0; i < n; i++) {
        const m = (L[i] + R[i]) * 0.5 * comp;
        const s = (L[i] - R[i]) * 0.5 * cur.width * comp;
        L[i] = m + s;
        R[i] = m - s;
      }
    }

    this.echo.process(L, R, n, cur.echoTime, cur.echoFeedback, cur.echoMix);

    const dryG = Math.min(1, 2 - 2 * cur.reverbMix);
    const wetG = Math.min(1, 2 * cur.reverbMix) * cur.reverbIntensity * 1.5;
    if (wetG > 0) {
      this.reverb.process(
        L,
        R,
        wl,
        wr,
        n,
        cur.reverbSize,
        cur.reverbDecay,
        cur.reverbTone,
        cur.reverbPredelay,
      );
      this.reverbOn = true;
      for (let i = 0; i < n; i++) {
        L[i] = L[i] * dryG + wl[i] * wetG;
        R[i] = R[i] * dryG + wr[i] * wetG;
      }
    } else {
      if (this.reverbOn) {
        this.reverb.clear();
        this.reverbOn = false;
      }
      if (dryG !== 1)
        for (let i = 0; i < n; i++) {
          L[i] *= dryG;
          R[i] *= dryG;
        }
    }

    // Noise beds follow the transport; at the end of a track they linger.
    const bedT = this.playing ? 0.12 : this.ended ? 1.1 : 0.09;
    this.bedGain += (1 - Math.exp(-n / (bedT * sr))) * ((this.playing ? 1 : 0) - this.bedGain);
    if (this.bedGain < 1e-5) this.bedGain = 0;
    const bed = this.bedGain * w1;
    if (bed > 0)
      this.noise.process(
        L,
        R,
        n,
        cur.crackle * bed,
        cur.vinylNoise * bed,
        cur.hiss * bed,
        cur.roomNoise * bed,
      );

    for (const [id, s] of this.ambient) this.mixAmbient(id, s, bed, n);

    const out = dbToGain(cur.output);
    let pk = 0;
    for (let i = 0; i < n; i++) {
      const l = (L[i] = L[i] * out + dl[i]);
      const r = (R[i] = R[i] * out + dr[i]);
      const m = Math.max(Math.abs(l), Math.abs(r));
      if (m > pk) pk = m;
    }
    if (pk > this.peak) this.peak = pk;
    this.quiet = pk < 0.00003 ? this.quiet + n : 0;

    this.limiter.process(L, R, n);
    outL.set(L, o);
    outR.set(R, o);
  }

  private mixAmbient(id: string, s: AmbientSlot, bed: number, n: number) {
    if (!s.L || !s.R) return;
    if (!s.loop && s.pos >= s.L.length && !s.audition) {
      s.gain = 0;
      return;
    }
    const want = s.volume * s.volume * Math.max(s.audition ? 1 : 0, s.inMix ? bed : 0);
    const g0 = s.gain;
    let g1 = g0 + (1 - Math.exp(-n / (0.05 * this.sampleRate))) * (want - g0);
    if (g1 < 1e-5) g1 = 0;
    s.gain = g1;
    if (g0 === 0 && g1 === 0) return;
    const { L, R } = this;
    const len = s.L.length;
    for (let i = 0; i < n; i++) {
      if (s.pos >= len) {
        if (!s.loop) {
          if (s.audition) {
            s.audition = false;
            this.finished.push(id);
          }
          s.gain = 0;
          return;
        }
        s.pos = 0;
      }
      const g = g0 + ((g1 - g0) * i) / n;
      L[i] += s.L[s.pos] * g;
      R[i] += s.R[s.pos] * g;
      s.pos++;
    }
  }
}
