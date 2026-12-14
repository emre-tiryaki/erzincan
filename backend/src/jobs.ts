import type { FastifyInstance } from 'fastify';
import { MAX_DELAY_DAYS, type NewJob } from '../../shared/types.ts';
import type { DemoStore } from './demo-store.ts';
import { planResponseSchema } from './plan.ts';

const text = { type: 'string', minLength: 1, pattern: '\\S' } as const;

export const newJobSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['streetId', 'type', 'depth', 'durationDays', 'cost'],
  oneOf: [{ required: ['agencyId'] }, { required: ['agencyName'] }],
  properties: {
    streetId: text,
    agencyName: { ...text, maxLength: 120 },
    agencyId: text,
    type: { ...text, maxLength: 120 },
    depth: { type: 'string', enum: ['deep', 'shallow', 'surface'] },
    depthMeters: { type: 'number', minimum: 0 },
    durationDays: { type: 'integer', minimum: 1, maximum: MAX_DELAY_DAYS },
    cost: { type: 'number', minimum: 0 },
    urgent: { type: 'boolean' },
    finalAsphalt: { type: 'boolean' },
    startDay: { type: 'integer', minimum: 0, maximum: MAX_DELAY_DAYS },
    plannedDay: { type: 'integer', minimum: 0 },
  },
} as const;

// Records a job defined on the web map and returns the plan data with it.
export async function jobsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post<{ Body: NewJob }>(
    '/jobs',
    { schema: { body: newJobSchema, response: { 201: planResponseSchema } } },
    async (req, reply) => {
      try {
        store.createJob({ ...req.body, type: req.body.type.trim() });
      } catch (err) {
        // The store rejects an unknown street with a RangeError; that is the client's mistake.
        if (err instanceof RangeError) throw Object.assign(err, { statusCode: 400 });
        throw err;
      }
      return reply.status(201).send(store.getPlan(req.body.streetId));
    },
  );
}
