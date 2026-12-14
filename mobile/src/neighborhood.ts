import { brokenPlan, type Delay, type Job, type Option, type Plan, type PlanData, type Street } from './shared.ts';

// What the app loads from the API: GET /plan plus GET /options (the active delay and its options).
export interface ServerData extends Pick<PlanData, 'jobs' | 'plan' | 'agencies' | 'streets' | 'startDate'>,
    Partial<Pick<PlanData, 'futureJobs'>> {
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
  road: Street;
  works: Work[];
  finish: Date; // day the street's last work (the final asphalt) is done
  delayDays: number;
  delayedJob?: Job;
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// The plan's start date ("YYYY-MM-DD") as a local calendar day.
const planStart = (startDate: string) => {
  const [y, m, d] = startDate.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Last plan day (exclusive) of the street's jobs; 0 when it has none.
const streetFinish = (plan: Plan, jobs: Job[]) =>
  Math.max(0, ...plan.jobs.filter((s) => jobs.some((j) => j.id === s.jobId)).map((s) => s.endDay));

// The street's jobs on the calendar, from the plan's start date in the database. With an active delay the
// plan is the one that breaks when nothing is re-planned (option A).
export function streetWorks(streetId: string, data: ServerData, today = new Date()): StreetWorks {
  const road = data.streets.find((s) => s.id === streetId) ?? { id: streetId, name: streetId, lines: [] };
  const base = addDays(today, 0);
  const onStreet = data.jobs.filter((j) => j.streetId === streetId);
  const { plan: initial, delay } = data;
  const late = delay && data.options.length > 0 ? delay : null;
  const plan: Plan = late ? brokenPlan(data.options) : initial;
  const day0 = planStart(data.startDate);
  // Later dated jobs (plannedDay) sit outside the plan, dug separately on their own day.
  const dated = (data.futureJobs ?? [])
    .filter((j) => j.streetId === streetId && j.plannedDay !== undefined)
    .map((j) => ({ jobId: j.id, startDay: j.plannedDay!, endDay: j.plannedDay! + j.durationDays, job: j }));
  const works = [
    ...plan.jobs.flatMap((s) => {
      const job = onStreet.find((j) => j.id === s.jobId);
      return job ? [{ ...s, job }] : [];
    }),
    ...dated,
  ]
    .sort((a, b) => a.startDay - b.startDay)
    .map(({ job, startDay, endDay }): Work => {
      const start = addDays(day0, startDay);
      const end = addDays(day0, endDay - 1);
      const status = base < start ? 'planned' : base > end ? 'done' : 'active';
      return { job, start, end, status };
    });
  const finishDay = Math.max(streetFinish(plan, onStreet), ...dated.map((d) => d.endDay));
  const delayDays = Math.max(0, finishDay - streetFinish(initial, onStreet));

  return {
    road,
    works,
    finish: works.length ? addDays(day0, finishDay - 1) : base,
    delayDays,
    delayedJob: late && delayDays > 0 ? data.jobs.find((j) => j.id === late.jobId) : undefined,
  };
}

export function streetStatus(s: StreetWorks): StreetStatus {
  if (s.works.length === 0) return 'none';
  if (s.works.some((w) => w.status === 'active')) return 'active';
  return s.works.some((w) => w.status === 'planned') ? 'planned' : 'done';
}

const order: Record<StreetStatus, number> = { active: 0, planned: 1, done: 2, none: 3 };

// Streets in the database with works, those being dug right now first.
export const neighborhood = (data: ServerData, today = new Date()): StreetWorks[] =>
  data.streets
    .map((s) => streetWorks(s.id, data, today))
    .filter((s) => s.works.length > 0)
    .sort((a, b) => order[streetStatus(a)] - order[streetStatus(b)]);
