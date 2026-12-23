import { AMBIENT_IDS, type AmbientId } from '../ambient/catalog.ts';
import { HP_OFF, LP_OFF, NEUTRAL, type EngineParams } from '../dsp/params.ts';

export interface AmbientMix {
  on: boolean;
  /** 0..100 */
  volume: number;
  loop: boolean;
}

export interface LofiSettings {
  on: boolean;
  crackle: number;
  vinylNoise: number;
  hiss: number;
  roomNoise: number;
  saturation: number;
  warmth: number;
  wow: number;
  crush: number;
  grit: number;
  compression: number;
  softHighs: number;
  muffle: number;
}

export interface Settings {
  speed: number;
  pitch: number;
  preservePitch: boolean;
  reverb: {
    on: boolean;
    intensity: number;
    size: number;
    decay: number;
    mix: number;
    tone: number;
    predelay: number;
  };
  eq: {
    on: boolean;
    bass: number;
    treble: number;
    bands: [number, number, number, number, number];
    highpass: number;
    lowpass: number;
  };
  width: number;
  echo: { on: boolean; time: number; feedback: number; mix: number };
  distortion: { on: boolean; amount: number };
  lofi: LofiSettings;
  ambient: Partial<Record<AmbientId, AmbientMix>>;
  /** Output trim in dB. */
  output: number;
}

export const LOFI_ZERO: Omit<LofiSettings, 'on'> = {
  crackle: 0,
  vinylNoise: 0,
  hiss: 0,
  roomNoise: 0,
  saturation: 0,
  warmth: 0,
  wow: 0,
  crush: 0,
  grit: 0,
  compression: 0,
  softHighs: 0,
  muffle: 0,
};

/** What "Reset all" returns to: the uploaded track, unchanged. */
export const DEFAULTS: Settings = {
  speed: 1,
  pitch: 0,
  preservePitch: false,
  reverb: { on: false, intensity: 60, size: 60, decay: 3.2, mix: 30, tone: 50, predelay: 20 },
  eq: { on: true, bass: 0, treble: 0, bands: [0, 0, 0, 0, 0], highpass: HP_OFF, lowpass: LP_OFF },
  width: 100,
  echo: { on: false, time: 380, feedback: 35, mix: 25 },
  distortion: { on: false, amount: 25 },
  lofi: { on: false, ...LOFI_ZERO },
  ambient: {},
  output: 0,
};

export const AMBIENT_DEFAULT: AmbientMix = { on: false, volume: 50, loop: true };
export const ambientOf = (s: Settings, id: AmbientId): AmbientMix => s.ambient[id] ?? AMBIENT_DEFAULT;

/** Flatten UI settings into engine units. Switched-off sections become neutral. */
export function toEngine(s: Settings): EngineParams {
  const p: EngineParams = { ...NEUTRAL };
  p.speed = s.speed;
  p.pitchFactor = (s.preservePitch ? 1 : s.speed) * (s.pitch === 0 ? 1 : Math.pow(2, s.pitch / 12));
  p.reverbSize = s.reverb.size / 100;
  p.reverbDecay = s.reverb.decay;
  p.reverbTone = s.reverb.tone / 100;
  p.reverbPredelay = s.reverb.predelay / 1000;
  p.reverbIntensity = s.reverb.intensity / 100;
  p.reverbMix = s.reverb.on ? s.reverb.mix / 100 : 0;
  if (s.eq.on) {
    p.bass = s.eq.bass;
    p.treble = s.eq.treble;
    [p.eq0, p.eq1, p.eq2, p.eq3, p.eq4] = s.eq.bands;
    p.highpass = s.eq.highpass;
    p.lowpass = s.eq.lowpass;
  }
  p.width = s.width / 100;
  p.echoTime = s.echo.time / 1000;
  p.echoFeedback = s.echo.feedback / 100;
  p.echoMix = s.echo.on ? s.echo.mix / 100 : 0;
  p.distortion = s.distortion.on ? s.distortion.amount / 100 : 0;
  if (s.lofi.on)
    for (const k of Object.keys(LOFI_ZERO) as (keyof typeof LOFI_ZERO)[]) p[k] = s.lofi[k] / 100;
  p.output = s.output;
  return p;
}

export const activeAmbient = (s: Settings): AmbientId[] => AMBIENT_IDS.filter((id) => s.ambient[id]?.on);

export interface ActiveEffect {
  key: 'time' | 'reverb' | 'tone' | 'effects' | 'lofi' | 'ambience';
  label: string;
}

const signed = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
export const fmtSpeed = (v: number) => v.toFixed(v * 100 === Math.round(v * 100) ? 2 : 3);

/** The stages that are really changing the sound right now. */
export function activeEffects(s: Settings, ambientName: (id: AmbientId) => string): ActiveEffect[] {
  const out: ActiveEffect[] = [];
  if (s.speed !== 1) out.push({ key: 'time', label: `${fmtSpeed(s.speed)}× speed` });
  if (s.pitch !== 0) out.push({ key: 'time', label: `${signed(s.pitch)} st pitch` });
  if (s.preservePitch && s.speed !== 1) out.push({ key: 'time', label: 'Pitch kept' });
  if (s.reverb.on && s.reverb.mix > 0 && s.reverb.intensity > 0)
    out.push({ key: 'reverb', label: `Reverb ${s.reverb.decay.toFixed(1)} s` });
  if (s.eq.on) {
    if (s.eq.bass) out.push({ key: 'tone', label: `Bass ${signed(s.eq.bass)} dB` });
    if (s.eq.treble) out.push({ key: 'tone', label: `Treble ${signed(s.eq.treble)} dB` });
    if (s.eq.bands.some((b) => b !== 0)) out.push({ key: 'tone', label: 'EQ' });
    if (s.eq.highpass > HP_OFF) out.push({ key: 'tone', label: 'High-pass' });
    if (s.eq.lowpass < LP_OFF) out.push({ key: 'tone', label: 'Low-pass' });
  }
  if (s.width !== 100) out.push({ key: 'effects', label: `Width ${s.width}%` });
  if (s.echo.on && s.echo.mix > 0) out.push({ key: 'effects', label: 'Echo' });
  if (s.distortion.on && s.distortion.amount > 0) out.push({ key: 'effects', label: 'Distortion' });
  if (s.lofi.on) {
    const n = Object.keys(LOFI_ZERO).filter((k) => s.lofi[k as keyof typeof LOFI_ZERO] > 0).length;
    if (n) out.push({ key: 'lofi', label: `Lo-fi ×${n}` });
  }
  for (const id of activeAmbient(s)) out.push({ key: 'ambience', label: ambientName(id) });
  return out;
}

/** Fill gaps in stored settings, so saves from older versions keep opening. */
export function normalise(x: Partial<Settings> | undefined): Settings {
  const d = structuredClone(DEFAULTS);
  if (!x) return d;
  return {
    ...d,
    ...x,
    reverb: { ...d.reverb, ...x.reverb },
    eq: { ...d.eq, ...x.eq },
    echo: { ...d.echo, ...x.echo },
    distortion: { ...d.distortion, ...x.distortion },
    lofi: { ...d.lofi, ...x.lofi },
    ambient: { ...x.ambient },
  };
}
