import type { AmbientId } from '../ambient/catalog.ts';
import { DEFAULTS, LOFI_ZERO, normalise, type LofiSettings, type Settings } from './settings.ts';

type Patch = {
  [K in keyof Settings]?: Settings[K] extends object ? Partial<Settings[K]> : Settings[K];
};

export interface Preset {
  id: string;
  name: string;
  character: string;
  kind: 'full' | 'lofi' | 'custom';
  settings: Settings;
}

const amb = (...xs: [AmbientId, number][]) =>
  Object.fromEntries(xs.map(([id, volume]) => [id, { on: true, volume, loop: true }]));

function build(p: Patch): Settings {
  return normalise({
    ...p,
    reverb: { ...DEFAULTS.reverb, on: !!p.reverb, ...p.reverb },
    eq: { ...DEFAULTS.eq, ...p.eq },
    echo: { ...DEFAULTS.echo, on: !!p.echo, ...p.echo },
    distortion: { ...DEFAULTS.distortion, on: !!p.distortion, ...p.distortion },
    lofi: { ...DEFAULTS.lofi, on: !!p.lofi, ...p.lofi },
  } as Partial<Settings>);
}

const full = (id: string, name: string, character: string, p: Patch): Preset => ({
  id,
  name,
  character,
  kind: 'full',
  settings: build(p),
});

/** One-click looks. Each replaces every setting. */
export const PRESETS: Preset[] = [
  full('slowed-reverb', 'Slowed + Reverb', 'Slow, atmospheric, spacious', {
    speed: 0.82,
    reverb: { intensity: 72, size: 68, decay: 4.2, mix: 34, tone: 46 },
    eq: { bass: 2.5, treble: -1 },
  }),
  full('extra-slowed', 'Extra Slowed', 'Deep and heavily slowed', {
    speed: 0.68,
    reverb: { intensity: 80, size: 80, decay: 5.5, mix: 38, tone: 40 },
    eq: { bass: 3.5, treble: 1 },
  }),
  full('dreamy', 'Dreamy', 'Soft reverb and atmospheric effects', {
    speed: 0.88,
    reverb: { intensity: 90, size: 85, decay: 6.5, mix: 46, tone: 62, predelay: 35 },
    eq: { bass: -1, treble: 1.5, highpass: 45, lowpass: 13500 },
    width: 135,
    echo: { time: 420, feedback: 32, mix: 16 },
    lofi: { ...LOFI_ZERO, wow: 22 },
  }),
  full('heartbreak', 'Heartbreak', 'Emotional, echoing, melancholic', {
    speed: 0.8,
    pitch: -0.5,
    reverb: { intensity: 82, size: 74, decay: 5.2, mix: 40, tone: 34, predelay: 45 },
    eq: { bass: 1.5, treble: -2.5, bands: [0, 1, -1.5, 0, 0], lowpass: 11000 },
    echo: { time: 540, feedback: 42, mix: 26 },
  }),
  full('night-drive', 'Night Drive', 'Deep bass and spacious reverb', {
    speed: 0.85,
    reverb: { intensity: 68, size: 76, decay: 3.8, mix: 30, tone: 40 },
    eq: { bass: 6, treble: 0.5, bands: [2, -1.5, 0, 0, 1] },
    width: 125,
    lofi: { ...LOFI_ZERO, saturation: 18, compression: 30 },
  }),
  full('classic-lofi', 'Classic Lo-Fi', 'Warm vinyl and muted frequencies', {
    speed: 0.93,
    reverb: { intensity: 45, size: 35, decay: 1.4, mix: 18, tone: 36 },
    eq: { bass: 1.5 },
    lofi: { ...LOFI_ZERO, crackle: 48, vinylNoise: 30, warmth: 55, saturation: 28, softHighs: 38, muffle: 40, compression: 45, wow: 18 },
  }),
  full('rainy-evening', 'Rainy Evening', 'Lo-fi with rainfall', {
    speed: 0.9,
    reverb: { intensity: 58, size: 52, decay: 2.6, mix: 26, tone: 38 },
    lofi: { ...LOFI_ZERO, crackle: 26, warmth: 45, saturation: 18, softHighs: 34, muffle: 36, compression: 32 },
    ambient: amb(['rain', 58], ['windowRain', 34]),
  }),
  full('sleep-mode', 'Sleep Mode', 'Soft, slow, peaceful sound', {
    speed: 0.75,
    reverb: { intensity: 78, size: 82, decay: 6, mix: 42, tone: 22 },
    eq: { bass: 1, treble: -5, lowpass: 5200 },
    width: 115,
    lofi: { ...LOFI_ZERO, compression: 42, warmth: 30 },
    ambient: amb(['brown', 34]),
    output: -2,
  }),
  full('nostalgic', 'Nostalgic', 'Vintage tape and warm sound', {
    speed: 0.9,
    reverb: { intensity: 52, size: 48, decay: 2.2, mix: 22, tone: 40 },
    eq: { highpass: 70 },
    width: 85,
    lofi: { ...LOFI_ZERO, hiss: 42, wow: 48, saturation: 46, warmth: 60, softHighs: 36, muffle: 26, compression: 30 },
  }),
  full('chill-vibes', 'Chill Vibes', 'Relaxed, balanced audio', {
    speed: 0.92,
    reverb: { intensity: 50, size: 50, decay: 2.2, mix: 20, tone: 52 },
    eq: { bass: 2, treble: -1.5 },
    width: 112,
    lofi: { ...LOFI_ZERO, warmth: 28, compression: 25 },
  }),
  full('ambient', 'Ambient', 'Spacious and atmospheric', {
    speed: 0.7,
    preservePitch: true,
    reverb: { intensity: 100, size: 100, decay: 9.5, mix: 62, tone: 42, predelay: 60 },
    eq: { bass: -1, highpass: 60, lowpass: 9500 },
    width: 145,
    echo: { time: 720, feedback: 45, mix: 22 },
    ambient: amb(['wind', 30], ['peaceful', 22]),
  }),
];

const lofi = (
  id: string,
  name: string,
  character: string,
  l: Partial<LofiSettings>,
  ambient: Settings['ambient'] = {},
): Preset => ({
  id: `lofi-${id}`,
  name,
  character,
  kind: 'lofi',
  settings: build({ lofi: { ...LOFI_ZERO, ...l }, ambient }),
});

/** Lo-fi textures. These swap the lo-fi section and leave speed, reverb and EQ alone. */
export const LOFI_PRESETS: Preset[] = [
  lofi('classic', 'Classic Lo-Fi', 'Crackle, warmth, rolled-off top', { crackle: 45, vinylNoise: 28, warmth: 50, saturation: 25, softHighs: 40, muffle: 38, compression: 45, crush: 12 }),
  lofi('vintage-tape', 'Vintage Tape', 'Hiss, flutter and saturation', { hiss: 52, wow: 58, saturation: 55, warmth: 48, softHighs: 32, compression: 28 }),
  lofi('rainy-night', 'Rainy Night', 'Muted, with rain outside', { crackle: 22, warmth: 40, softHighs: 40, muffle: 46, compression: 35 }, amb(['windowRain', 55])),
  lofi('late-study', 'Late Night Study', 'Even, quiet, out of the way', { crackle: 18, roomNoise: 26, warmth: 38, softHighs: 34, muffle: 32, compression: 65 }),
  lofi('nostalgic-memories', 'Nostalgic Memories', 'Worn tape from a drawer', { hiss: 34, crackle: 24, wow: 72, saturation: 34, warmth: 55, softHighs: 46, muffle: 34, crush: 16 }),
  lofi('dreamy', 'Dreamy Lo-Fi', 'Slow drift, soft edges', { wow: 44, warmth: 36, softHighs: 46, muffle: 28, compression: 38, roomNoise: 14 }),
  lofi('warm-vinyl', 'Warm Vinyl', 'Full low end, old pressing', { crackle: 62, vinylNoise: 48, warmth: 78, saturation: 20, softHighs: 24, compression: 22 }),
  lofi('sleepy', 'Sleepy Chill', 'Very muffled and level', { roomNoise: 30, warmth: 45, softHighs: 58, muffle: 58, compression: 55, wow: 24 }),
];

export interface ReverbPreset {
  id: string;
  name: string;
  values: Omit<Settings['reverb'], 'on'>;
}

export const REVERB_PRESETS: ReverbPreset[] = [
  { id: 'room', name: 'Room', values: { intensity: 55, size: 22, decay: 0.9, mix: 24, tone: 58, predelay: 5 } },
  { id: 'plate', name: 'Plate', values: { intensity: 70, size: 38, decay: 2.1, mix: 30, tone: 78, predelay: 12 } },
  { id: 'hall', name: 'Hall', values: { intensity: 75, size: 70, decay: 3.6, mix: 34, tone: 50, predelay: 25 } },
  { id: 'cathedral', name: 'Cathedral', values: { intensity: 82, size: 92, decay: 7, mix: 40, tone: 42, predelay: 45 } },
  { id: 'cloud', name: 'Cloud', values: { intensity: 95, size: 100, decay: 10, mix: 55, tone: 64, predelay: 60 } },
  { id: 'abyss', name: 'Abyss', values: { intensity: 100, size: 100, decay: 14, mix: 60, tone: 14, predelay: 80 } },
];

/** Settings after choosing a preset. */
export function applyPreset(current: Settings, p: Preset): Settings {
  if (p.kind !== 'lofi') return structuredClone(p.settings);
  return structuredClone({
    ...current,
    lofi: p.settings.lofi,
    ambient: { ...current.ambient, ...p.settings.ambient },
  });
}

export const findPreset = (id: string | null) => [...PRESETS, ...LOFI_PRESETS].find((p) => p.id === id);
