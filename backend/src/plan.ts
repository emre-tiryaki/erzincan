import type { FastifyInstance } from 'fastify';
import type { DemoStore } from './demo-store.ts';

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
    depthMeters: { type: 'number' },
    durationDays: { type: 'integer' },
    cost: { type: 'number' },
    urgent: { type: 'boolean' },
    dependsOn: { type: 'array', items: { type: 'string' } },
    finalAsphalt: { type: 'boolean' },
    earliestDay: { type: 'integer' },
    plannedDay: { type: 'integer' },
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

// GET /plan and POST /reset both return the jobs and their initial plan.
const streetSchema = {
  type: 'object',
  required: ['id', 'name', 'lines'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    lines: { type: 'array', items: { type: 'array', items: { type: 'array', items: { type: 'number' } } } },
  },
} as const;

const namedRecordSchema = {
  type: 'object',
  required: ['id', 'name'],
  properties: { id: { type: 'string' }, name: { type: 'string' } },
} as const;

export const planResponseSchema = {
  type: 'object',
  required: ['jobs', 'plan', 'streets', 'agencies', 'futureJobs', 'startDate', 'suggestedDelay'],
  properties: {
    jobs: { type: 'array', items: jobSchema },
    plan: planSchema,
    streets: { type: 'array', items: streetSchema },
    agencies: { type: 'array', items: namedRecordSchema },
    futureJobs: { type: 'array', items: jobSchema },
    startDate: { type: 'string' },
    suggestedDelay: {
      type: ['object', 'null'],
      required: ['jobId', 'days'],
      properties: { jobId: { type: 'string' }, days: { type: 'integer' } },
    },
    winterBan: {
      type: 'object',
      required: ['startDay', 'endDay'],
      properties: { startDay: { type: 'integer' }, endDay: { type: 'integer' } },
    },
  },
} as const;

export async function planRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get(
    '/plan',
    {
      schema: { response: { 200: planResponseSchema } },
    },
    async () => store.getPlan(),
  );
}
