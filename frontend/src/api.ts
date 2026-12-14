import type { Delay, Job, Option, Plan, ScheduledJob } from '../../shared/types.ts';

// Yanıt biçimleri: docs/api.md
export interface PlanResponse {
  jobs: Job[];
  plan: Plan;
}

export interface Conflict {
  jobId: string;
  withJobId: string;
}

export interface DelayResponse {
  delay: Delay;
  jobs: ScheduledJob[];
  conflicts: Conflict[];
}

export interface OptionsResponse {
  delay: Delay | null;
  options: Option[];
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, init);
  const body = await res.json();
  if (!res.ok) throw new ApiError(res.status, body.error.code, body.error.message);
  return body as T;
}

export const getPlan = () => request<PlanResponse>('/plan');

export const postDelay = (delay: Delay) =>
  request<DelayResponse>('/delay', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(delay),
  });

export const getOptions = () => request<OptionsResponse>('/options');

export const postReset = () => request<PlanResponse>('/reset', { method: 'POST' });
