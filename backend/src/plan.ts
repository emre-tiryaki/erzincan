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
    readyDay: { type: 'integer' },
    durationDays: { type: 'integer' },
    cost: { type: 'number' },
    urgent: { type: 'boolean' },
    dependsOn: { type: 'array', items: { type: 'string' } },
    finalAsphalt: { type: 'boolean' },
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
const namedRecordSchema = {
  type: 'object',
  required: ['id', 'name'],
  properties: { id: { type: 'string' }, name: { type: 'string' } },
} as const;

export const planResponseSchema = {
  type: 'object',
  required: ['jobs', 'plan', 'streets', 'agencies', 'futureJobs', 'startDate', 'suggestedDelay', 'streetScenarios'],
  properties: {
    jobs: { type: 'array', items: jobSchema },
    plan: planSchema,
    publishedPlan: planSchema,
    streets: { type: 'array', items: namedRecordSchema },
    agencies: { type: 'array', items: namedRecordSchema },
    futureJobs: { type: 'array', items: jobSchema },
    startDate: { type: 'string' },
    suggestedDelay: {
      type: ['object', 'null'],
      required: ['jobId', 'days'],
      properties: { jobId: { type: 'string' }, days: { type: 'integer' } },
    },
    streetScenarios: {
      type: 'array',
      items: {
        type: 'object',
        required: ['roadId', 'startedDaysAgo', 'delayed'],
        properties: { roadId: { type: 'string' }, startedDaysAgo: { type: 'integer' }, delayed: { type: 'boolean' } },
      },
    },
  },
} as const;

export async function planRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get<{ Querystring: { streetId?: string } }>(
    '/plan',
    {
      schema: { response: { 200: planResponseSchema } },
    },
    async ({ query }) => {
      if (query.streetId && !store.hasStreet(query.streetId))
        throw Object.assign(new Error('Unknown street'), { statusCode: 404 });
      return store.getPlan(query.streetId);
    },
  );
}
