// Günler, planın başlangıcından itibaren gün indeksidir (0 = ilk gün). Takvime çevirmek arayüzün işidir.

export type Depth = 'deep' | 'shallow' | 'surface';

export const MAX_DELAY_DAYS = 14;

export function isValidDelayDays(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= MAX_DELAY_DAYS;
}

export type LatLng = [number, number]; // [lat, lng]

export interface Street {
  id: string;
  name: string;
  lines: LatLng[][]; // the street's geometry: one or more polylines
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
  depthMeters?: number; // hattın yerden derinliği (m), derinlik çakışması kontrolü için
  durationDays: number;
  cost: number;
  urgent: boolean;
  dependsOn?: string[];
  finalAsphalt?: boolean;
  earliestDay?: number; // the job enters the initial plan but never starts before this day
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

// A job defined from the web map: POST /jobs. The agency is found or created by name; a plannedDay makes it a
// later dated job outside the initial plan.
export interface NewJob extends Pick<Job, 'streetId' | 'type' | 'depth' | 'depthMeters' | 'durationDays' | 'cost' | 'urgent'> {
  agencyName: string;
  finalAsphalt?: boolean;
  earliestDay?: number;
  plannedDay?: number;
}

// POST /jobs/preview: where a new job would start and the planned jobs it would push later.
export interface JobPreview {
  startDay: number;
  endDay: number; // exclusive
  shifted: { jobId: string; fromDay: number; toDay: number }[];
}

export interface PlanData {
  jobs: Job[];
  plan: Plan;
  streets: Street[];
  agencies: Agency[];
  futureJobs: Job[];
  startDate: string;
  suggestedDelay: Delay | null;
  winterBan?: WinterBan; // omitted when the database has no ban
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
  decideBy?: number; // A dışında: seçenek bu günden sonra seçilirse uygulanamaz (gün indeksi)
  savings?: number; // yalnızca D: ileri tarihli işler ayrı kazıyla yapılsaydı ne kadar pahalı olurdu (TL)
}

// A candidate option the planner left out, with a short Turkish reason.
export interface ExcludedOption {
  id: Option['id'];
  reason: string;
}

// Kırılma noktası: [fromDays, toDays] gün gecikmede plan aynı sonucu verir.
export interface Breakpoint {
  fromDays: number;
  toDays: number;
  kind: 'absorbed' | 'extra-digs' | 'winter-ban';
  extraDigs: number; // yalnızca 'extra-digs' için: ilk plana göre ek kazı
  label: string;
}
