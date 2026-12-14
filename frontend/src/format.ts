import type { Job } from './api.ts';

export const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`;

type Tone = 'accent' | 'warning' | 'danger' | 'success';

const icons: Record<string, string> = {
  'dogalgaz-ariza': 'local_fire_department',
  'icme-suyu': 'water_drop',
  kanalizasyon: 'plumbing',
  elektrik: 'bolt',
  fiber: 'lan',
  asfalt: 'road',
};

// Job types the map form offers. Only the kind of work; agency, duration and cost come from the user.
export const jobKinds: { type: string; depth: Job['depth']; icon: string; urgent?: true; finalAsphalt?: true }[] = [
  { type: 'Doğalgaz arıza onarımı', depth: 'shallow', icon: 'local_fire_department', urgent: true },
  { type: 'İçme suyu hattı', depth: 'deep', icon: 'water_drop' },
  { type: 'Kanalizasyon hattı', depth: 'deep', icon: 'plumbing' },
  { type: 'Elektrik kablosu', depth: 'shallow', icon: 'bolt' },
  { type: 'Fiber hat', depth: 'shallow', icon: 'lan' },
  { type: 'Nihai asfalt', depth: 'surface', icon: 'road', finalAsphalt: true },
];

export const jobIcon = (j: Job) => icons[j.id] ?? jobKinds.find((k) => k.type === j.type)?.icon ?? 'construction';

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
