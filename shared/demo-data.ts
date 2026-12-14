import type { Agency, Delay, Job, Street } from './types.ts';

export const demoStreets: Street[] = [
  { id: 'demo-sokak', name: 'Renkli ?ak?l Soka??' },
];

export const demoAgencies: Agency[] = [
  { id: 'su-kanalizasyon', name: 'Duru P?nar Su ve Kanalizasyon ?daresi' },
  { id: 'dogalgaz', name: 'Mavi K?v?lc?m Do?algaz' },
  { id: 'elektrik', name: 'I??l Vadi Elektrik' },
  { id: 'telekom', name: 'Bulut ?rg? Telekom' },
  { id: 'belediye', name: '?ak?lkent Belediyesi' },
];

// Sentetik demo verisi: tek sokak, birkaç kurumun işleri ve nihai asfalt.
export const demoJobs: Job[] = [
  {
    id: 'dogalgaz-ariza',
    streetId: 'demo-sokak',
    agencyId: 'dogalgaz',
    type: 'Doğalgaz arıza onarımı',
    depth: 'shallow',
    durationDays: 1,
    cost: 20_000,
    urgent: true,
  },
  {
    id: 'icme-suyu',
    streetId: 'demo-sokak',
    agencyId: 'su-kanalizasyon',
    type: 'İçme suyu hattı',
    depth: 'deep',
    durationDays: 5,
    cost: 300_000,
    urgent: false,
  },
  {
    id: 'kanalizasyon',
    streetId: 'demo-sokak',
    agencyId: 'su-kanalizasyon',
    type: 'Kanalizasyon hattı',
    depth: 'deep',
    durationDays: 4,
    cost: 250_000,
    urgent: false,
  },
  {
    id: 'elektrik',
    streetId: 'demo-sokak',
    agencyId: 'elektrik',
    type: 'Elektrik kablosu',
    depth: 'shallow',
    durationDays: 3,
    cost: 120_000,
    urgent: false,
  },
  {
    id: 'fiber',
    streetId: 'demo-sokak',
    agencyId: 'telekom',
    type: 'Fiber hat',
    depth: 'shallow',
    durationDays: 2,
    cost: 60_000,
    urgent: false,
  },
  {
    id: 'asfalt',
    streetId: 'demo-sokak',
    agencyId: 'belediye',
    type: 'Nihai asfalt',
    depth: 'surface',
    durationDays: 2,
    cost: 150_000,
    urgent: false,
    finalAsphalt: true,
  },
];

// Demo gecikmesi: su işi 6 gün gecikir.
export const demoDelay: Delay = { jobId: 'icme-suyu', days: 6 };
