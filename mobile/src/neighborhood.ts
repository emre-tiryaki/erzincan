import type { Agency, Delay, Job, PermitArea, PlanData, Road } from './shared.ts';

export interface PlannedStreet {
  road: Road;
  data: PlanData;
  delay: Delay | null;
}

export interface ServerData {
  roads: Road[];
  plans: PlannedStreet[];
  agencies: Agency[];
  permitAreas: PermitArea[];
}

export type WorkStatus = 'done' | 'active' | 'planned';
export type StreetStatus = WorkStatus | 'none';

export interface Work {
  job: Job;
  start: Date;
  end: Date;
  status: WorkStatus;
}

export interface StreetWorks {
  road: Road;
  works: Work[];
  finish: Date;
  delayDays: number;
  delayedJob?: Job;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function streetWorks(roadId: string, data: ServerData, today = new Date()): StreetWorks {
  const road = data.roads.find((entry) => entry.id === roadId)!;
  const street = data.plans.find((entry) => entry.road.id === roadId);
  const base = addDays(today, 0);
  if (!street) return { road, works: [], finish: base, delayDays: 0 };

  const { jobs, futureJobs, plan: initial, publishedPlan, startDate } = street.data;
  const jobById = new Map([...jobs, ...futureJobs].map((job) => [job.id, job]));
  const plan = publishedPlan ?? initial;
  const [year, month, day] = startDate.split('-').map(Number);
  const day0 = new Date(year, month - 1, day);
  const included = new Set(plan.jobs.map((job) => job.jobId));
  const separate = futureJobs.flatMap((job) =>
    job.plannedDay === undefined || included.has(job.id)
      ? []
      : [{ jobId: job.id, startDay: job.plannedDay, endDay: job.plannedDay + job.durationDays }],
  );
  const schedule = [...plan.jobs, ...separate];
  const works = schedule.sort((a, b) => a.startDay - b.startDay).map((s): Work => {
    const start = addDays(day0, s.startDay);
    const end = addDays(day0, s.endDay - 1);
    const status = base < start ? 'planned' : base > end ? 'done' : 'active';
    return { job: jobById.get(s.jobId)!, start, end, status };
  });

  return {
    road,
    works,
    finish: addDays(day0, Math.max(0, plan.finishDay - 1, ...schedule.map((job) => job.endDay - 1))),
    delayDays: street.delay?.days ?? 0,
    delayedJob: street.delay ? jobById.get(street.delay.jobId) : undefined,
  };
}

export function streetStatus(s: StreetWorks): StreetStatus {
  if (s.works.length === 0) return 'none';
  if (s.works.some((w) => w.status === 'active')) return 'active';
  return s.works.some((w) => w.status === 'planned') ? 'planned' : 'done';
}

const order: Record<StreetStatus, number> = { active: 0, planned: 1, done: 2, none: 3 };

export const neighborhood = (data: ServerData, today = new Date()): StreetWorks[] =>
  data.plans
    .map(({ road }) => streetWorks(road.id, data, today))
    .filter((s) => s.works.length > 0)
    .sort((a, b) => order[streetStatus(a)] - order[streetStatus(b)]);
