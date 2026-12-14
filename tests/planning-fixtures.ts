import type { Agency, Delay, Job, Street, StreetScenario, WinterBan } from '../shared/types.ts';

export const demoStreets: Street[] = [
  { id: 'demo-sokak', name: 'Fevzi Paşa Caddesi' },
];

export const demoAgencies: Agency[] = [
  { id: 'su-kanalizasyon', name: 'Duru Pınar Su ve Kanalizasyon İdaresi' },
  { id: 'dogalgaz', name: 'Mavi Kıvılcım Doğalgaz' },
  { id: 'elektrik', name: 'Işıl Vadi Elektrik' },
  { id: 'telekom', name: 'Bulut Örgü Telekom' },
  { id: 'belediye', name: 'Çakılkent Belediyesi' },
];

// Sentetik demo verisi: tek sokak, birkaç kurumun işleri ve nihai asfalt.
export const demoJobs: Job[] = [
  {
    id: 'dogalgaz-ariza',
    streetId: 'demo-sokak',
    agencyId: 'dogalgaz',
    type: 'Doğalgaz arıza onarımı',
    depth: 'shallow',
    depthMeters: 0.8,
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
    depthMeters: 1.5,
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
    depthMeters: 2.0,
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
    depthMeters: 1.0,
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
    depthMeters: 0.5,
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
    depthMeters: 0.1,
    durationDays: 2,
    cost: 150_000,
    urgent: false,
    finalAsphalt: true,
  },
];

// İleri tarihli işler: aynı sokakta ~5 ay sonra ayrı kazıyla yapılacak. Gecikmede öne çekilebilir (D seçeneği).
export const demoFutureJobs: Job[] = [
  {
    id: 'fiber-genisleme',
    streetId: 'demo-sokak',
    agencyId: 'telekom',
    type: 'Fiber hat genişletme',
    depth: 'shallow',
    depthMeters: 0.5,
    durationDays: 2,
    cost: 60_000,
    urgent: false,
    plannedDay: 150,
  },
];

// Demo gecikmesi: su işi 6 gün gecikir.
export const demoDelay: Delay = { jobId: 'icme-suyu', days: 6 };

// Demo planı 14 Kasım 2026'da başlar. Kış yasağı 1 Aralık (17. gün) – 28 Şubat; 1 Mart 2027 (107. gün) serbest.
export const demoStartDate = '2026-11-14';
export const demoWinterBan: WinterBan = { startDay: 17, endDay: 107 };

export const demoStreetScenarios: StreetScenario[] = [
  { roadId: 'fevzi-pasa-caddesi', startedDaysAgo: 4, delayed: true },
  { roadId: 'ordu-caddesi', startedDaysAgo: 9, delayed: false },
  { roadId: 'halitpasa-caddesi', startedDaysAgo: -5, delayed: false },
  { roadId: '13-subat-caddesi', startedDaysAgo: 30, delayed: false },
];
