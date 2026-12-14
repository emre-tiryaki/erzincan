import type { FastifyInstance } from 'fastify';
import { generateOptions } from '../../planner/src/planner.ts';
import { MAX_DELAY_DAYS, type Option } from '../../shared/types.ts';
import type { DemoStore } from './demo-store.ts';

const badRequest = (message: string) => Object.assign(new Error(message), { statusCode: 400 });

export async function streetRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get<{ Querystring: { search?: string; id?: string; bbox?: string } }>(
    '/streets',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: { search: { type: 'string', maxLength: 120 }, id: { type: 'string' }, bbox: { type: 'string' } },
        },
      },
    },
    ({ query }) => {
      const values = query.bbox?.split(',').map(Number);
      if (
        values &&
        (values.length !== 4 ||
          values.some((v) => !Number.isFinite(v)) ||
          values[0] > values[2] ||
          values[1] > values[3] ||
          values[0] < -90 ||
          values[2] > 90 ||
          values[1] < -180 ||
          values[3] > 180)
      )
        throw badRequest('Invalid bounding box');
      return store.listRoads(query.search, query.id, values as [number, number, number, number] | undefined);
    },
  );
  app.get('/street-plans', () => store.listPlans());
  app.get('/permit-areas', () => store.listPermitAreas());
  app.get('/jobs', () => store.listJobs());
  app.post<{ Body: Parameters<DemoStore['createJob']>[0] }>(
    '/jobs',
    {
      schema: {
        body: {
          type: 'object',
          required: ['streetId', 'agencyId', 'type', 'depth', 'durationDays', 'cost', 'startDay'],
          properties: {
            streetId: { type: 'string', minLength: 1 },
            agencyId: { type: 'string', minLength: 1 },
            type: { type: 'string', minLength: 1, maxLength: 120 },
            depth: { enum: ['deep', 'shallow', 'surface'] },
            durationDays: { type: 'integer', minimum: 1, maximum: 365 },
            cost: { type: 'number', minimum: 0, maximum: 1_000_000_000_000 },
            startDay: { type: 'integer', minimum: 0, maximum: MAX_DELAY_DAYS },
          },
        },
      },
    },
    ({ body }, reply) => {
      try {
        if (!body.type.trim()) throw new RangeError('Job name is required');
        return reply.code(201).send(store.createJob({ ...body, type: body.type.trim() }));
      } catch (error) {
        if (error instanceof RangeError) throw badRequest(error.message);
        throw error;
      }
    },
  );
  app.post<{ Params: { jobId: string }; Body: { streetId: string; startDay?: number } }>(
    '/jobs/:jobId/assignment',
    {
      schema: {
        body: {
          type: 'object',
          required: ['streetId'],
          properties: {
            streetId: { type: 'string', minLength: 1 },
            startDay: { type: 'integer', minimum: 0, maximum: MAX_DELAY_DAYS },
          },
        },
      },
    },
    (req) => {
      try {
        store.assignJob(req.params.jobId, req.body.streetId, req.body.startDay ?? 0);
      } catch (error) {
        if (error instanceof RangeError) throw badRequest(error.message);
        throw error;
      }
      return { jobId: req.params.jobId, streetId: req.body.streetId };
    },
  );
  app.post<{
    Params: { streetId: string };
    Body: { jobId: string; days: number; optionId: Option['id'] };
  }>(
    '/streets/:streetId/plan',
    {
      schema: {
        body: {
          type: 'object',
          required: ['jobId', 'days', 'optionId'],
          properties: {
            jobId: { type: 'string' },
            days: { type: 'integer' },
            optionId: { enum: ['A', 'B', 'C', 'D'] },
          },
        },
      },
    },
    (req) => {
      const { streetId } = req.params;
      const { jobId, days, optionId } = req.body;
      const { jobs, futureJobs, winterBan, delays, activeDelay, costs } = store.getState(streetId, jobId);
      if (!activeDelay || activeDelay.days !== days) throw badRequest('The saved delay has changed');
      const option = generateOptions(jobs, activeDelay, winterBan, futureJobs, delays, costs).find(
        (item) => item.id === optionId,
      );
      if (!option || option.violations.length) throw badRequest('This option cannot be applied');
      store.publish(streetId, option.plan);
      return { plan: option.plan };
    },
  );
}
