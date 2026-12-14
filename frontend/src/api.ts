// HTTP client for the backend API (docs/api.md). Used by the web app and, through mobile/src/shared.ts,
// by the mobile app. Errors carry the API's error code: { error: { code, message } }.
import type { Agency, Breakpoint, Delay, Job, Option, PermitArea, Plan, PlanData, Road, ScheduledJob, StreetPlanSummary } from '../../shared/types.ts';

export type { Agency, Breakpoint, Delay, Job, Option, PermitArea, Plan, PlanData, Road, StreetPlanSummary };

export interface OptionsData {
  delay: Delay | null;
  options: Option[];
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

const scopeQuery = (streetId?: string) => streetId ? `?streetId=${encodeURIComponent(streetId)}` : '';

export const fetchPlan = (streetId?: string) => request<PlanData>('/plan' + scopeQuery(streetId));

export const fetchOptions = (streetId?: string, jobId?: string) => {
  const query = new URLSearchParams();
  if (streetId) query.set('streetId', streetId);
  if (jobId) query.set('jobId', jobId);
  return request<OptionsData>('/options?' + query);
};

export const fetchRoads = () => request<Road[]>('/streets?bbox=-90,-180,90,180');
export const fetchStreetPlans = () => request<StreetPlanSummary[]>('/street-plans');
export const fetchRoad = (id: string) => request<Road[]>(`/streets?id=${encodeURIComponent(id)}`).then((roads) => roads[0]);
export const fetchPermitAreas = () => request<PermitArea[]>('/permit-areas');
export const fetchJobs = () => request<Job[]>('/jobs');
const postJson = <T>(path: string, data: unknown) => request<T>(path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
});

export const assignJob = (streetId: string, jobId: string, startDay: number) =>
  queueWrite(() => postJson<{ streetId: string; jobId: string }>(`/jobs/${encodeURIComponent(jobId)}/assignment`, { streetId, startDay }));

export const publishPlan = (streetId: string, delay: Delay, optionId: Option['id']) =>
  queueWrite(() => postJson<{ plan: Plan }>(`/streets/${encodeURIComponent(streetId)}/plan`, { ...delay, optionId }));

export type NewJob = Pick<Job, 'streetId' | 'agencyId' | 'type' | 'depth' | 'durationDays' | 'cost'> & { startDay: number };
export const createJob = (job: NewJob) =>
  queueWrite(() => postJson<{ id: string; streetId: string }>('/jobs', job));

export interface BreakpointsData {
  jobId: string;
  maxDays: number;
  bands: Breakpoint[];
}

export const fetchBreakpoints = (jobId: string, optionId?: Option['id']) =>
  request<BreakpointsData>(`/breakpoints?jobId=${encodeURIComponent(jobId)}${optionId ? `&optionId=${optionId}` : ''}`);

// Apply edits and resets in UI order, even when the previous request is still pending.
let pendingWrite: Promise<unknown> = Promise.resolve();

function queueWrite<T>(run: () => Promise<T>): Promise<T> {
  const result = pendingWrite.then(run);
  pendingWrite = result.catch(() => undefined);
  return result;
}

export const resetDelay = (streetId?: string, jobId?: string) => {
  const query = new URLSearchParams();
  if (streetId) query.set('streetId', streetId);
  if (jobId) query.set('jobId', jobId);
  return queueWrite(() => request<PlanData>('/reset?' + query, { method: 'POST' }));
};

// Records the delay on the server (it replaces any earlier one) and returns the replanned options.
export function replan(delay: Delay): Promise<ReplanResult> {
  return queueWrite(async () => {
    const impact = await request<DelayImpact>('/delay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(delay),
    });
    const { delay: activeDelay, options } = await fetchOptions(undefined, delay.jobId);
    if (activeDelay?.jobId !== delay.jobId || activeDelay.days !== delay.days) {
      throw new ApiError('DELAY_CHANGED', 'Gecikme başka bir oturumda değişti.');
    }
    return { impact, options };
  });
}

export const agencyName = (j: Job, agencies: Agency[]) =>
  agencies.find((agency) => agency.id === j.agencyId)?.name ?? j.agencyId;

// The plan as it breaks when nothing is re-planned: keep the order and wait (option A).
export const brokenPlan = (options: Option[]): Plan => (options.find((o) => o.id === 'A') ?? options[0]).plan;

// Recommend the cheapest option that breaks no rule. Only a suggestion; AYKOME decides.
export const recommend = (options: Option[]): Option['id'] | undefined =>
  options.filter((o) => o.violations.length === 0).sort((a, b) => a.cost - b.cost)[0]?.id;
