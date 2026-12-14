import type { FastifyInstance } from 'fastify';
import { generateOptions } from '../../planner/src/planner.ts';
import { demoFutureJobs, demoWinterBan } from '../../shared/demo-data.ts';
import { delaySchema } from './delay.ts';
import type { DemoStore } from './demo-store.ts';
import { planSchema } from './plan.ts';

const optionSchema = {
  type: 'object',
  required: [
    'id',
    'title',
    'plan',
    'finishDay',
    'delayDays',
    'excavationCount',
    'cost',
    'violations',
    'rationale',
    'winterBan',
  ],
  properties: {
    id: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
    title: { type: 'string' },
    plan: planSchema,
    finishDay: { type: 'integer' },
    delayDays: { type: 'integer' },
    excavationCount: { type: 'integer' },
    cost: { type: 'number' },
    violations: {
      type: 'array',
      items: {
        type: 'object',
        required: ['rule', 'jobId', 'message'],
        properties: { rule: { type: 'string' }, jobId: { type: 'string' }, message: { type: 'string' } },
      },
    },
    rationale: { type: 'string' },
    winterBan: { type: 'boolean' },
  },
} as const;

// Options for the active delay. Before any delay there is nothing to compare: { delay: null, options: [] }.
export async function optionsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get(
    '/options',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            required: ['delay', 'options'],
            properties: {
              delay: { ...delaySchema, type: ['object', 'null'] },
              options: { type: 'array', items: optionSchema },
            },
          },
        },
      },
    },
    async () => {
      const { jobs, activeDelay } = store.getState();
      return {
        delay: activeDelay,
        options: activeDelay ? generateOptions(jobs, activeDelay, demoWinterBan, demoFutureJobs) : [],
      };
    },
  );
}
