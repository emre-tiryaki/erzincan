// Günler, planın başlangıcından itibaren gün indeksidir (0 = ilk gün). Takvime çevirmek arayüzün işidir.

export type Depth = 'deep' | 'shallow' | 'surface';

export interface Job {
  id: string;
  agency: string;
  type: string;
  depth: Depth;
  durationDays: number;
  cost: number;
  urgent: boolean;
  dependsOn?: string[];
  finalAsphalt?: boolean;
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

export interface Delay {
  jobId: string;
  days: number;
}

export type Rule = 'urgent-first' | 'deep-first' | 'asphalt-last' | 'dependency';

export interface Violation {
  rule: Rule;
  jobId: string;
  message: string;
}

export interface Option {
  id: 'A' | 'B' | 'C';
  title: string;
  plan: Plan;
  finishDay: number;
  delayDays: number;
  excavationCount: number;
  cost: number;
  violations: Violation[];
  rationale: string;
}
