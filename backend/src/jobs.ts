import type { FastifyInstance } from 'fastify';
import type { NewJob } from '../../shared/types.ts';
import type { DemoStore } from './demo-store.ts';
import { planResponseSchema } from './plan.ts';

const text = { type: 'string', minLength: 1, pattern: '\\S' } as const;

export const newJobSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['streetId', 'agencyName', 'type', 'depth', 'durationDays', 'cost', 'urgent'],
  properties: {
    streetId: text,
    agencyName: text,
    type: text,
    depth: { type: 'string', enum: ['deep', 'shallow', 'surface'] },
    depthMeters: { type: 'number', minimum: 0 },
    durationDays: { type: 'integer', minimum: 1 },
    cost: { type: 'number', minimum: 0 },
    urgent: { type: 'boolean' },
    finalAsphalt: { type: 'boolean' },
    earliestDay: { type: 'integer', minimum: 0 },
    plannedDay: { type: 'integer', minimum: 0 },
  },
} as const;

const day = { type: 'integer' } as const;

const previewSchema = {
  type: 'object',
  required: ['startDay', 'endDay', 'shifted'],
  properties: {
    startDay: day,
    endDay: day,
    shifted: {
      type: 'array',
      items: {
        type: 'object',
        required: ['jobId', 'fromDay', 'toDay'],
        properties: { jobId: { type: 'string' }, fromDay: day, toDay: day },
      },
    },
  },
} as const;

// Records a job defined on the web map and returns the plan data with it.
export async function jobsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post<{ Body: NewJob }>(
    '/jobs',
    { schema: { body: newJobSchema, response: { 201: planResponseSchema } } },
    async (req, reply) => {
      try {
        store.addJob(req.body);
      } catch (err) {
        // The store rejects an unknown street with a RangeError; that is the client's mistake.
        if (err instanceof RangeError) throw Object.assign(err, { statusCode: 400 });
        throw err;
      }
      return reply.status(201).send(store.getPlan());
    },
  );

  app.post<{ Body: NewJob }>(
    '/jobs/preview',
    { schema: { body: newJobSchema, response: { 200: previewSchema } } },
    async (req) => {
      try {
        return store.previewJob(req.body);
      } catch (err) {
        if (err instanceof RangeError) throw Object.assign(err, { statusCode: 400 });
        throw err;
      }
    },
  );
}
