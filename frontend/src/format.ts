import type { Job } from './api.ts';

export const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`;

type Tone = 'accent' | 'warning' | 'danger' | 'success';

// Job types the map form offers. Only the kind of work; agency, duration and cost come from the user.
// depthMeters: the usual depth of the line in meters (#67), used by the 3D street model and the depth conflict check.
export const jobKinds: {
  type: string;
  depth: Job['depth'];
  depthMeters: number;
  icon: string;
  urgent?: true;
  finalAsphalt?: true;
}[] = [
  { type: 'Doğalgaz arıza onarımı', depth: 'shallow', depthMeters: 0.8, icon: 'local_fire_department', urgent: true },
  { type: 'İçme suyu hattı', depth: 'deep', depthMeters: 1.5, icon: 'water_drop' },
  { type: 'Kanalizasyon hattı', depth: 'deep', depthMeters: 2, icon: 'plumbing' },
  { type: 'Elektrik kablosu', depth: 'shallow', depthMeters: 1, icon: 'bolt' },
  { type: 'Fiber hat', depth: 'shallow', depthMeters: 0.5, icon: 'lan' },
  { type: 'Nihai asfalt', depth: 'surface', depthMeters: 0.1, icon: 'road', finalAsphalt: true },
];

export const jobIcon = (j: Job) => jobKinds.find((k) => k.type === j.type)?.icon ?? 'construction';

export const jobTone = (j: Pick<Job, 'urgent' | 'finalAsphalt' | 'depth'>): Tone =>
  j.urgent ? 'danger' : j.finalAsphalt || j.depth === 'surface' ? 'success' : j.depth === 'deep' ? 'accent' : 'warning';

export const depthLabel = { deep: 'Derin hat', shallow: 'Sığ hat', surface: 'Yüzey' } as const;

// Tailwind needs full class names in source, so tones map to literal strings.
export const toneClass = {
  accent: { bar: 'bg-primary', tint: 'bg-accent-tint text-accent-text', text: 'text-accent' },
  warning: { bar: 'bg-warning', tint: 'bg-warning-tint text-warning-text', text: 'text-warning' },
  danger: { bar: 'bg-danger', tint: 'bg-danger-tint text-danger-text', text: 'text-danger' },
  success: { bar: 'bg-success', tint: 'bg-success-tint text-success-text', text: 'text-success' },
} as const;

export type { Tone };
