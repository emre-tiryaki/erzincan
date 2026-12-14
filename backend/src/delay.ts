import type { FastifyInstance } from 'fastify';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';
import type { DemoStore } from './demo-store.ts';
import type { Delay, Job, Plan, ScheduledJob } from './domain/types.ts';

export interface Conflict {
  jobId: string;
  withJobId: string;
}

// The broken plan: the initial schedule with only the delayed job shifted, before any replanning.
// The rules in checkRules do not catch this, so it lists jobs that now overlap on the same street.
export function breakPlan(jobs: Job[], plan: Plan, delay: Delay): { jobs: ScheduledJob[]; conflicts: Conflict[] } {
  const shifted = plan.jobs.map((s) =>
    s.jobId === delay.jobId ? { ...s, startDay: s.startDay + delay.days, endDay: s.endDay + delay.days } : s,
  );
  const street = new Map(jobs.map((j) => [j.id, j.streetId]));
  const moved = shifted.find((s) => s.jobId === delay.jobId)!;
  const conflicts = shifted
    .filter((s) => s !== moved && street.get(s.jobId) === street.get(moved.jobId))
    .filter((s) => s.startDay < moved.endDay && moved.startDay < s.endDay)
    .map((s) => ({ jobId: moved.jobId, withJobId: s.jobId }));
  return { jobs: shifted, conflicts };
}

const scheduledJobSchema = {
  type: 'object',
  required: ['jobId', 'startDay', 'endDay'],
  properties: { jobId: { type: 'string' }, startDay: { type: 'integer' }, endDay: { type: 'integer' } },
} as const;

export const delaySchema = {
  type: 'object',
  required: ['jobId', 'days'],
  properties: {
    jobId: { type: 'string', minLength: 1 },
    days: { type: 'integer', minimum: 1, maximum: MAX_DELAY_DAYS },
  },
} as const;

export async function delayRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post<{ Body: Delay }>(
    '/delay',
    {
      schema: {
        body: delaySchema,
        response: {
          200: {
            type: 'object',
            required: ['delay', 'jobs', 'conflicts'],
            properties: {
              delay: delaySchema,
              jobs: { type: 'array', items: scheduledJobSchema },
              conflicts: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['jobId', 'withJobId'],
                  properties: { jobId: { type: 'string' }, withJobId: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
    async (req) => {
      let streetId: string;
      try {
        streetId = store.applyDelay(req.body);
      } catch (err) {
        // The store rejects an unknown job with a RangeError; that is the client's mistake.
        if (err instanceof RangeError) throw Object.assign(err, { statusCode: 400 });
        throw err;
      }
      const { jobs, plan, delays } = store.getState(streetId);
      const prior = delays.filter((delay) => delay.jobId !== req.body.jobId);
      const baseline = {
        ...plan,
        jobs: plan.jobs.map((job) => {
          const days = prior.find((delay) => delay.jobId === job.jobId)?.days ?? 0;
          return { ...job, startDay: job.startDay + days, endDay: job.endDay + days };
        }),
      };
      return { delay: req.body, ...breakPlan(jobs, baseline, req.body) };
    },
  );
}
