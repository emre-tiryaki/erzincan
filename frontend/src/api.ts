// HTTP client for the backend API (docs/api.md). Used by the web app and, through mobile/src/shared.ts,
// by the mobile app. Errors carry the API's error code: { error: { code, message } }.
import type { Agency, Breakpoint, Delay, ExcludedOption, Job, JobPreview, LatLng, NewJob, Option, Plan, PlanData, ScheduledJob, Street } from '../../shared/types.ts';

export type { Agency, Breakpoint, Delay, Job, JobPreview, LatLng, NewJob, Option, Plan, PlanData, Street };

export interface OptionsData {
  delay: Delay | null;
  options: Option[];
  excluded: ExcludedOption[]; // candidates the planner left out, with the reason
  streetIds: string[]; // streets whose own plan the delay breaks; options are shown only for these
}

export interface DelayImpact {
  delay: Delay;
  jobs: ScheduledJob[];
  conflicts: { jobId: string; withJobId: string }[];
}

export interface ReplanResult {
  impact: DelayImpact;
  options: Option[];
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let base = 'http://localhost:3000';

export const setApiBase = (url: string) => {
  base = url.replace(/\/$/, '');
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(base + path, init);
  const body = await res.json();
  if (!res.ok) throw new ApiError(body.error?.code ?? 'HTTP_ERROR', body.error?.message ?? res.statusText);
  return body as T;
}

export const fetchPlan = () => request<PlanData>('/plan');

export const fetchOptions = () => request<OptionsData>('/options');

export interface BreakpointsData {
  jobId: string;
  maxDays: number;
  bands: Breakpoint[];
}

export const fetchBreakpoints = (jobId: string) =>
  request<BreakpointsData>(`/breakpoints?jobId=${encodeURIComponent(jobId)}`);

// Apply edits and resets in UI order, even when the previous request is still pending.
let pendingWrite: Promise<unknown> = Promise.resolve();

function queueWrite<T>(run: () => Promise<T>): Promise<T> {
  const result = pendingWrite.then(run);
  pendingWrite = result.catch(() => undefined);
  return result;
}

// Saves a job defined on the map and returns the plan data with it.
export const createJob = (job: NewJob) =>
  queueWrite(() =>
    request<PlanData>('/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(job) }),
  );

// Where a job would land in the plan and which jobs it would push later, without saving it.
export const previewJob = (job: NewJob) =>
  request<JobPreview>('/jobs/preview', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(job),
  });

// Jury demo: the demo jobs onto a real street of an empty database (POST /demo).
export const loadDemo = () => queueWrite(() => request<PlanData>('/demo', { method: 'POST' }));

export const resetDelay = () => queueWrite(() => request<PlanData>('/reset', { method: 'POST' }));

// Records the delay on the server (it replaces any earlier one) and returns the replanned options.
export function replan(delay: Delay): Promise<ReplanResult> {
  return queueWrite(async () => {
    const impact = await request<DelayImpact>('/delay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(delay),
    });
    const { delay: activeDelay, options } = await fetchOptions();
    if (activeDelay?.jobId !== delay.jobId || activeDelay.days !== delay.days) {
      throw new ApiError('DELAY_CHANGED', 'Gecikme başka bir oturumda değişti.');
    }
    return { impact, options };
  });
}

export const agencyName = (j: Job, agencies: Agency[]) =>
  agencies.find((agency) => agency.id === j.agencyId)?.name ?? j.agencyId;
export const streetName = (j: Job, streets: Street[]) => streets.find((s) => s.id === j.streetId)?.name ?? j.streetId;

// The plan as it breaks when nothing is re-planned: keep the order and wait (option A).
export const brokenPlan = (options: Option[]): Plan => (options.find((o) => o.id === 'A') ?? options[0]).plan;

// Last plan day (exclusive) for the jobs on one street.
export const streetFinishDay = (plan: Plan, jobsOnStreet: Job[]): number => {
  const ids = new Set(jobsOnStreet.map((job) => job.id));
  return Math.max(0, ...plan.jobs.filter((job) => ids.has(job.jobId)).map((job) => job.endDay));
};

// Recommend the cheapest option that breaks no rule. Only a suggestion; AYKOME decides.
export const recommend = (options: Option[]): Option['id'] | undefined =>
  options.filter((o) => o.violations.length === 0).sort((a, b) => a.cost - b.cost)[0]?.id;
