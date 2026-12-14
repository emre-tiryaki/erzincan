import { brokenPlan, daysToWinterBan, streetFinishDay, type Delay, type Job, type Option, type Plan, type PlanData, type Street } from './shared.ts';

// What the app loads from the API: GET /plan plus GET /options (the active delay and its options).
export interface ServerData extends Pick<PlanData, 'jobs' | 'plan' | 'agencies' | 'streets' | 'startDate'>,
    Partial<Pick<PlanData, 'futureJobs' | 'winterBan'>> {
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
  works: Work[]; // the plan's jobs on the street
  later: Work[]; // later dated jobs (plannedDay), dug separately outside the plan
  finish: Date; // day the street's final asphalt (else its last plan work) is done
  delayDays: number;
  delayedJob?: Job;
  daysToWinterBan?: number; // set only when this few more days of delay push the street into the winter ban
  distance?: number; // metres from the citizen, when their location is known
}

// Warn only when the ban is this close; further off it is not news for residents.
const WINTER_WARN_DAYS = 14;

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// The plan's start date ("YYYY-MM-DD") as a local calendar day.
const planStart = (startDate: string) => {
  const [y, m, d] = startDate.split('-').map(Number);
  return new Date(y, m - 1, d);
};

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
  const toWork = ({ job, startDay, endDay }: { job: Job; startDay: number; endDay: number }): Work => {
    const start = addDays(day0, startDay);
    const end = addDays(day0, endDay - 1);
    const status = base < start ? 'planned' : base > end ? 'done' : 'active';
    return { job, start, end, status };
  };
  const works = plan.jobs
    .flatMap((s) => {
      const job = onStreet.find((j) => j.id === s.jobId);
      return job ? [{ ...s, job }] : [];
    })
    .sort((a, b) => a.startDay - b.startDay)
    .map(toWork);
  // Later dated jobs (plannedDay) sit outside the plan: they move neither the delay nor the asphalt date.
  const later = (data.futureJobs ?? [])
    .filter((j) => j.streetId === streetId && j.plannedDay !== undefined)
    .map((j) => toWork({ job: j, startDay: j.plannedDay!, endDay: j.plannedDay! + j.durationDays }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const delayDays = Math.max(0, streetFinishDay(plan, onStreet) - streetFinishDay(initial, onStreet));
  // Urgent repairs are exempt from the ban, so only the street's other open work counts.
  const open = onStreet.filter((j) => !j.urgent && works.some((w) => w.job.id === j.id && w.status !== 'done'));
  const toBan = open.length > 0 ? daysToWinterBan(streetFinishDay(plan, open), data.winterBan) : null;
  const asphalt = works.find((w) => w.job.finalAsphalt) ?? works.at(-1) ?? later.at(-1);

  return {
    road,
    works,
    later,
    finish: asphalt?.end ?? base,
    delayDays,
    daysToWinterBan: toBan !== null && toBan <= WINTER_WARN_DAYS ? toBan : undefined,
    delayedJob: late && delayDays > 0 ? data.jobs.find((j) => j.id === late.jobId) : undefined,
  };
}

export function streetStatus(s: StreetWorks): StreetStatus {
  const all = [...s.works, ...s.later];
  if (all.length === 0) return 'none';
  if (all.some((w) => w.status === 'active')) return 'active';
  return all.some((w) => w.status === 'planned') ? 'planned' : 'done';
}
const order: Record<StreetStatus, number> = { active: 0, planned: 1, done: 2, none: 3 };

// Streets in the database with works, those being dug right now first.
export const neighborhood = (data: ServerData, today = new Date()): StreetWorks[] =>
  data.streets
    .map((s) => streetWorks(s.id, data, today))
    .filter((s) => s.works.length + s.later.length > 0)
    .sort((a, b) => order[streetStatus(a)] - order[streetStatus(b)]);
