/** The flat numeric vector the engine runs on. UI settings are flattened into it. */
export const PARAM_KEYS = [
  'speed',
  'pitchFactor',
  'wow',
  'saturation',
  'warmth',
  'grit',
  'distortion',
  'crush',
  'muffle',
  'softHighs',
  'compression',
  'crackle',
  'vinylNoise',
  'hiss',
  'roomNoise',
  'highpass',
  'bass',
  'eq0',
  'eq1',
  'eq2',
  'eq3',
  'eq4',
  'treble',
  'lowpass',
  'width',
  'echoTime',
  'echoFeedback',
  'echoMix',
  'reverbIntensity',
  'reverbSize',
  'reverbDecay',
  'reverbTone',
  'reverbPredelay',
  'reverbMix',
  'output',
] as const;

export type ParamKey = (typeof PARAM_KEYS)[number];
export type EngineParams = Record<ParamKey, number>;

export const EQ_BANDS = [
  { freq: 60, q: 0.9, label: '60' },
  { freq: 250, q: 0.9, label: '250' },
  { freq: 1000, q: 0.9, label: '1k' },
  { freq: 4000, q: 0.9, label: '4k' },
  { freq: 12000, q: 0.8, label: '12k' },
] as const;

export const BASS_FREQ = 110;
export const TREBLE_FREQ = 6500;
export const HP_OFF = 20;
export const LP_OFF = 20000;

/** A chain that changes nothing. */
export const NEUTRAL: EngineParams = {
  speed: 1,
  pitchFactor: 1,
  wow: 0,
  saturation: 0,
  warmth: 0,
  grit: 0,
  distortion: 0,
  crush: 0,
  muffle: 0,
  softHighs: 0,
  compression: 0,
  crackle: 0,
  vinylNoise: 0,
  hiss: 0,
  roomNoise: 0,
  highpass: HP_OFF,
  bass: 0,
  eq0: 0,
  eq1: 0,
  eq2: 0,
  eq3: 0,
  eq4: 0,
  treble: 0,
  lowpass: LP_OFF,
  width: 1,
  echoTime: 0.35,
  echoFeedback: 0.35,
  echoMix: 0,
  reverbIntensity: 0,
  reverbSize: 0.6,
  reverbDecay: 3,
  reverbTone: 0.5,
  reverbPredelay: 0.02,
  reverbMix: 0,
  output: 0,
};
