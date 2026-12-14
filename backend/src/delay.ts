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
      // Emergency repairs are never postponed, so they cannot be reported as delayed.
      if (store.getState().jobs.some((j) => j.id === req.body.jobId && j.urgent))
        throw Object.assign(new Error(`Urgent job cannot be delayed: ${req.body.jobId}`), { statusCode: 400 });
      try {
        store.applyDelay(req.body);
      } catch (err) {
        // The store rejects an unknown job with a RangeError; that is the client's mistake.
        if (err instanceof RangeError) throw Object.assign(err, { statusCode: 400 });
        throw err;
      }
      const { jobs, plan, activeDelay } = store.getState();
      return { delay: activeDelay!, ...breakPlan(jobs, plan, activeDelay!) };
    },
  );
}
