import type { Job } from './types.ts';

// Sentetik demo verisi: tek sokak, birkaç kurumun işleri ve nihai asfalt.
export const demoJobs: Job[] = [
  {
    id: 'dogalgaz-ariza',
    agency: 'Doğalgaz dağıtım',
    type: 'Doğalgaz arıza onarımı',
    depth: 'shallow',
    durationDays: 1,
    cost: 20_000,
    urgent: true,
  },
  {
    id: 'icme-suyu',
    agency: 'Su ve kanalizasyon idaresi',
    type: 'İçme suyu hattı',
    depth: 'deep',
    durationDays: 5,
    cost: 300_000,
    urgent: false,
  },
  {
    id: 'kanalizasyon',
    agency: 'Su ve kanalizasyon idaresi',
    type: 'Kanalizasyon hattı',
    depth: 'deep',
    durationDays: 4,
    cost: 250_000,
    urgent: false,
  },
  {
    id: 'elektrik',
    agency: 'Elektrik dağıtım',
    type: 'Elektrik kablosu',
    depth: 'shallow',
    durationDays: 3,
    cost: 120_000,
    urgent: false,
  },
  { id: 'fiber', agency: 'Telekom', type: 'Fiber hat', depth: 'shallow', durationDays: 2, cost: 60_000, urgent: false },
  {
    id: 'asfalt',
    agency: 'Belediye',
    type: 'Nihai asfalt',
    depth: 'surface',
    durationDays: 2,
    cost: 150_000,
    urgent: false,
    finalAsphalt: true,
  },
];

// Demo gecikmesi: su işi 6 gün gecikir.
export const demoDelay = { jobId: 'icme-suyu', days: 6 };
