import { brokenPlan, roadById, roads, type Delay, type Job, type Option, type Plan, type Road } from './shared.ts';

// What the app loads from the API: GET /plan plus GET /options (the active delay and its options).
export interface ServerData {
  jobs: Job[];
  plan: Plan;
  delay: Delay | null;
  options: Option[];
}

export type WorkStatus = 'done' | 'active' | 'planned';
export type StreetStatus = WorkStatus | 'none';

export interface Work {
  job: Job;
  start: Date;
  end: Date; // last working day, inclusive
  status: WorkStatus;
}

export interface StreetWorks {
  road: Road;
  works: Work[];
  finish: Date; // day the final asphalt is done
  delayDays: number;
  delayedJob?: Job;
}

// Synthetic: these streets run the demo plan, each started a different number of days before today.
// The delayed street shows the server's active delay as the plan stands before AYKOME decides (keep order, wait).
const scenarios: Record<string, { startedDaysAgo: number; delayed?: boolean }> = {
  'fevzi-pasa-caddesi': { startedDaysAgo: 4, delayed: true },
  'ordu-caddesi': { startedDaysAgo: 9 },
  'halitpasa-caddesi': { startedDaysAgo: -5 },
  '13-subat-caddesi': { startedDaysAgo: 30 },
};

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function streetWorks(roadId: string, data: ServerData, today = new Date()): StreetWorks {
  const road = roadById(roadId)!;
  const scenario = scenarios[roadId];
  const base = addDays(today, 0);
  if (!scenario) return { road, works: [], finish: base, delayDays: 0 };

  const { jobs, plan: initial, delay } = data;
  const late = scenario.delayed && delay && data.options.length > 0 ? delay : null;
  const plan: Plan = late ? brokenPlan(data.options) : initial;
  const day0 = addDays(today, -scenario.startedDaysAgo);
  const works = [...plan.jobs]
    .sort((a, b) => a.startDay - b.startDay)
    .map((s): Work => {
      const start = addDays(day0, s.startDay);
      const end = addDays(day0, s.endDay - 1);
      const status = base < start ? 'planned' : base > end ? 'done' : 'active';
      return { job: jobs.find((j) => j.id === s.jobId)!, start, end, status };
    });

  return {
    road,
    works,
    finish: addDays(day0, plan.finishDay - 1),
    delayDays: plan.finishDay - initial.finishDay,
    delayedJob: late ? jobs.find((j) => j.id === late.jobId) : undefined,
  };
}

export function streetStatus(s: StreetWorks): StreetStatus {
  if (s.works.length === 0) return 'none';
  if (s.works.some((w) => w.status === 'active')) return 'active';
  return s.works.some((w) => w.status === 'planned') ? 'planned' : 'done';
}

const order: Record<StreetStatus, number> = { active: 0, planned: 1, done: 2, none: 3 };

// Streets with works, those being dug right now first.
export const neighborhood = (data: ServerData, today = new Date()): StreetWorks[] =>
  roads
    .map((r) => streetWorks(r.id, data, today))
    .filter((s) => s.works.length > 0)
    .sort((a, b) => order[streetStatus(a)] - order[streetStatus(b)]);
