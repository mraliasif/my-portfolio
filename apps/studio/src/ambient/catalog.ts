export interface AmbientInfo {
  id: string;
  name: string;
  group: 'Nature & Weather' | 'Peace & Relaxation' | 'Urban & Atmospheric';
  /** Lucide icon name, mapped in the UI. */
  icon: string;
  hint: string;
}

export const AMBIENT = [
  { id: 'rain', name: 'Rainfall', group: 'Nature & Weather', icon: 'CloudRain', hint: 'Steady, light drops' },
  { id: 'heavyRain', name: 'Heavy rain', group: 'Nature & Weather', icon: 'CloudRainWind', hint: 'Dense downpour' },
  { id: 'thunder', name: 'Thunderstorm', group: 'Nature & Weather', icon: 'CloudLightning', hint: 'Rain with rolling thunder' },
  { id: 'ocean', name: 'Ocean waves', group: 'Nature & Weather', icon: 'Waves', hint: 'Slow swells on a beach' },
  { id: 'river', name: 'Flowing river', group: 'Nature & Weather', icon: 'Droplets', hint: 'Bubbling stream' },
  { id: 'forest', name: 'Forest ambience', group: 'Nature & Weather', icon: 'Trees', hint: 'Leaves and far-off birds' },
  { id: 'birds', name: 'Birds chirping', group: 'Nature & Weather', icon: 'Bird', hint: 'Morning birdsong' },
  { id: 'wind', name: 'Wind', group: 'Nature & Weather', icon: 'Wind', hint: 'Slow, hollow gusts' },
  { id: 'peaceful', name: 'Peaceful ambience', group: 'Peace & Relaxation', icon: 'Sparkles', hint: 'Soft drone in A and E' },
  { id: 'meditation', name: 'Meditation bowls', group: 'Peace & Relaxation', icon: 'Flower2', hint: 'Singing bowls, long decay' },
  { id: 'chimes', name: 'Soft wind chimes', group: 'Peace & Relaxation', icon: 'Bell', hint: 'Sparse metal tubes' },
  { id: 'night', name: 'Gentle nighttime', group: 'Peace & Relaxation', icon: 'MoonStar', hint: 'Crickets in still air' },
  { id: 'fireplace', name: 'Fireplace', group: 'Peace & Relaxation', icon: 'Flame', hint: 'Low flames and pops' },
  { id: 'white', name: 'White noise', group: 'Peace & Relaxation', icon: 'AudioWaveform', hint: 'Bright and even' },
  { id: 'pink', name: 'Pink noise', group: 'Peace & Relaxation', icon: 'AudioLines', hint: 'Balanced and soft' },
  { id: 'brown', name: 'Brown noise', group: 'Peace & Relaxation', icon: 'Activity', hint: 'Deep and rumbling' },
  { id: 'cafe', name: 'Café ambience', group: 'Urban & Atmospheric', icon: 'Coffee', hint: 'Murmur and cups' },
  { id: 'city', name: 'Distant city', group: 'Urban & Atmospheric', icon: 'Building2', hint: 'Traffic a few streets away' },
  { id: 'train', name: 'Train ambience', group: 'Urban & Atmospheric', icon: 'TrainFront', hint: 'Carriage hum and rail joints' },
  { id: 'windowRain', name: 'Rain on a window', group: 'Urban & Atmospheric', icon: 'AppWindow', hint: 'Muffled, with taps on glass' },
] as const satisfies readonly AmbientInfo[];

export type AmbientId = (typeof AMBIENT)[number]['id'];
export const AMBIENT_IDS = AMBIENT.map((a) => a.id) as AmbientId[];
export const ambientInfo = (id: string) => AMBIENT.find((a) => a.id === id);
