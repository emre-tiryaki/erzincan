// HTTP client for the backend API (docs/api.md). Used by the web app and, through mobile/src/shared.ts,
// by the mobile app. Errors carry the API's error code: { error: { code, message } }.
import { demoAgencies, demoDelay } from '../../shared/demo-data.ts';
import type { Breakpoint, Delay, Job, Option, Plan, ScheduledJob } from '../../shared/types.ts';

export type { Breakpoint, Delay, Job, Option, Plan };

export interface PlanData {
  jobs: Job[];
  plan: Plan;
}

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

export const defaultDelay: Delay = demoDelay;

// The API has no agencies endpoint yet, so names come from the shared demo data.
export const agencyName = (j: Job) => demoAgencies.find((a) => a.id === j.agencyId)?.name ?? j.agencyId;

// The plan as it breaks when nothing is re-planned: keep the order and wait (option A).
export const brokenPlan = (options: Option[]): Plan => (options.find((o) => o.id === 'A') ?? options[0]).plan;

// Recommend the cheapest option that breaks no rule. Only a suggestion; AYKOME decides.
export const recommend = (options: Option[]): Option['id'] | undefined =>
  options.filter((o) => o.violations.length === 0).sort((a, b) => a.cost - b.cost)[0]?.id;
