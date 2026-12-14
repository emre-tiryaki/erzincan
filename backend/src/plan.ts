import type { FastifyInstance } from 'fastify';
import { buildInitialPlan } from '../../planner/src/planner.ts';
import { demoJobs } from '../../shared/demo-data.ts';

// Response schemas follow shared/types.ts.
const jobSchema = {
  type: 'object',
  required: ['id', 'streetId', 'agencyId', 'type', 'depth', 'durationDays', 'cost', 'urgent'],
  properties: {
    id: { type: 'string' },
    streetId: { type: 'string' },
    agencyId: { type: 'string' },
    type: { type: 'string' },
    depth: { type: 'string', enum: ['deep', 'shallow', 'surface'] },
    durationDays: { type: 'integer' },
    cost: { type: 'number' },
    urgent: { type: 'boolean' },
    dependsOn: { type: 'array', items: { type: 'string' } },
    finalAsphalt: { type: 'boolean' },
  },
} as const;

export const planSchema = {
  type: 'object',
  required: ['jobs', 'finishDay', 'excavationCount', 'cost'],
  properties: {
    jobs: {
      type: 'array',
      items: {
        type: 'object',
        required: ['jobId', 'startDay', 'endDay'],
        properties: {
          jobId: { type: 'string' },
          startDay: { type: 'integer' },
          endDay: { type: 'integer' },
        },
      },
    },
    finishDay: { type: 'integer' },
    excavationCount: { type: 'integer' },
    cost: { type: 'number' },
  },
} as const;

// shortcut: reads the demo data directly; switch to the in-memory store when #9 lands.
export async function planRoutes(app: FastifyInstance) {
  app.get(
    '/plan',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            required: ['jobs', 'plan'],
            properties: { jobs: { type: 'array', items: jobSchema }, plan: planSchema },
          },
        },
      },
    },
    async () => ({ jobs: demoJobs, plan: buildInitialPlan(demoJobs) }),
  );
}
