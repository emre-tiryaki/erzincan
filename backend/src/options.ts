import type { FastifyInstance } from 'fastify';
import { explainOptions } from '../../planner/src/planner.ts';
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
    savings: { type: 'number' },
  },
} as const;

// Options for the active delay, plus the candidates left out and why.
// Before any delay there is nothing to compare: { delay: null, options: [], excluded: [] }.
export async function optionsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get(
    '/options',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            required: ['delay', 'options', 'excluded'],
            properties: {
              delay: { ...delaySchema, type: ['object', 'null'] },
              options: { type: 'array', items: optionSchema },
              excluded: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['id', 'reason'],
                  properties: { id: { type: 'string', enum: ['A', 'B', 'C', 'D'] }, reason: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },
    async () => {
      const { jobs, activeDelay, winterBan, futureJobs } = store.getState();
      if (!activeDelay) return { delay: null, options: [], excluded: [] };
      return { delay: activeDelay, ...explainOptions(jobs, activeDelay, winterBan, futureJobs) };
    },
  );
}
