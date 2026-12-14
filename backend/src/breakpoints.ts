import type { FastifyInstance } from 'fastify';
import { findBreakpoints } from '../../planner/src/planner.ts';
import { demoWinterBan } from '../../shared/demo-data.ts';
import type { DemoStore } from './demo-store.ts';

const MAX_DAYS = 60;

const bandSchema = {
  type: 'object',
  required: ['fromDays', 'toDays', 'kind', 'extraDigs', 'label'],
  properties: {
    fromDays: { type: 'integer' },
    toDays: { type: 'integer' },
    kind: { type: 'string', enum: ['absorbed', 'extra-digs', 'winter-ban'] },
    extraDigs: { type: 'integer' },
    label: { type: 'string' },
  },
} as const;

// Early warning: how the plan changes if a job is delayed 0–60 days, as ranges with the same outcome.
export async function breakpointsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get<{ Querystring: { jobId: string } }>(
    '/breakpoints',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['jobId'],
          properties: { jobId: { type: 'string', minLength: 1 } },
        },
        response: {
          200: {
            type: 'object',
            required: ['jobId', 'maxDays', 'bands'],
            properties: {
              jobId: { type: 'string' },
              maxDays: { type: 'integer' },
              bands: { type: 'array', items: bandSchema },
            },
          },
        },
      },
    },
    async (req) => {
      const { jobId } = req.query;
      const { jobs } = store.getState();
      if (!jobs.some((j) => j.id === jobId))
        throw Object.assign(new Error(`Unknown job: ${jobId}`), { statusCode: 400 });
      return { jobId, maxDays: MAX_DAYS, bands: findBreakpoints(jobs, jobId, demoWinterBan, MAX_DAYS) };
    },
  );
}
