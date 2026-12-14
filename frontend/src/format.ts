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

export const jobIcon = (j: Job) => icons[j.id] ?? 'construction';

export const jobTone = (j: Job): Tone =>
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
