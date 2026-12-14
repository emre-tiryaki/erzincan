// Günler, planın başlangıcından itibaren gün indeksidir (0 = ilk gün). Takvime çevirmek arayüzün işidir.

export type Depth = 'deep' | 'shallow' | 'surface';

export const MAX_DELAY_DAYS = 365;

export function isValidDelayDays(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= MAX_DELAY_DAYS;
}

export interface Street {
  id: string;
  name: string;
}

export interface Road extends Street {
  lines: [number, number][][];
  highway: string;
}

export interface StreetPlanSummary extends Street {
  jobCount: number;
  published: boolean;
}

export interface PermitArea {
  roadId: string;
  polygon: [number, number][];
}

export interface Agency {
  id: string;
  name: string;
}

export interface Job {
  id: string;
  streetId: Street['id'];
  agencyId: Agency['id'];
  type: string;
  depth: Depth;
  depthMeters?: number; // hattın yerden derinliği (m); 3B görünüm ve derinlik çakışması için
  readyDay?: number;
  durationDays: number;
  cost: number;
  urgent: boolean;
  dependsOn?: string[];
  finalAsphalt?: boolean;
  plannedDay?: number; // ileri tarihli iş: planın dışında, bu günde kendi kazısıyla yapılacak
}

// Aynı sokakta derinlikleri birbirine çok yakın iki hat. Yalnızca uyarıdır, karar AYKOME'nindir.
export interface DepthConflict {
  jobId: string;
  withJobId: string;
  streetId: string;
  gapMeters: number;
}

export interface ScheduledJob {
  jobId: string;
  startDay: number;
  endDay: number; // hariç: iş endDay gününden önce biter
}

export interface Plan {
  jobs: ScheduledJob[];
  finishDay: number;
  excavationCount: number;
  cost: number;
}

// Kış kazı yasağı: [startDay, endDay) aralığında acil olmayan iş yapılamaz.
export interface WinterBan {
  startDay: number;
  endDay: number;
}

export interface Delay {
  jobId: string;
  days: number;
}

export interface PlanningCosts {
  excavation: number;
  delayDay: number;
  reasphalt: number;
}

export interface StreetScenario {
  roadId: string;
  startedDaysAgo: number;
  delayed: boolean;
}

export type NewJob = Pick<Job, 'streetId' | 'type' | 'depth' | 'durationDays' | 'cost'> &
  Partial<Pick<Job, 'urgent' | 'depthMeters' | 'finalAsphalt' | 'plannedDay'>> &
  ({ agencyId: string; agencyName?: never } | { agencyName: string; agencyId?: never }) & { startDay?: number };

export interface PlanData {
  jobs: Job[];
  plan: Plan;
  streets: Street[];
  agencies: Agency[];
  futureJobs: Job[];
  startDate: string;
  suggestedDelay: Delay | null;
  streetScenarios: StreetScenario[];
  publishedPlan?: Plan;
}

export type Rule = 'urgent-first' | 'deep-first' | 'asphalt-last' | 'dependency';

export interface Violation {
  rule: Rule;
  jobId: string;
  message: string;
}

export interface Option {
  id: 'A' | 'B' | 'C' | 'D';
  title: string;
  plan: Plan;
  finishDay: number;
  delayDays: number;
  excavationCount: number;
  cost: number;
  violations: Violation[];
  rationale: string;
  winterBan: boolean; // seçenekte en az bir iş kış yasağı yüzünden bahara kaydı
}

// Kırılma noktası: [fromDays, toDays] gün gecikmede plan aynı sonucu verir.
export interface Breakpoint {
  fromDays: number;
  toDays: number;
  kind: 'absorbed' | 'delayed' | 'extra-digs' | 'winter-ban' | 'unavailable';
  extraDigs: number;
  label: string;
}
