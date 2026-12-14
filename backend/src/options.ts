import type { FastifyInstance } from 'fastify';
import { explainOptions } from '../../planner/src/planner.ts';
import { breakPlan, delaySchema } from './delay.ts';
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
    decideBy: { type: 'integer' },
  },
} as const;

// Options for the active delay, plus the candidates left out and why, and the streets whose own plan the delay breaks.
// Before any delay there is nothing to compare: { delay: null, options: [], excluded: [], streetIds: [] }.
export async function optionsRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.get(
    '/options',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            required: ['delay', 'options', 'excluded', 'streetIds'],
            properties: {
              delay: { ...delaySchema, type: ['object', 'null'] },
              options: { type: 'array', items: optionSchema },
              streetIds: { type: 'array', items: { type: 'string' } },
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
      const { jobs, plan, activeDelay, winterBan, futureJobs } = store.getState();
      if (!activeDelay) return { delay: null, options: [], excluded: [], streetIds: [] };
      const street = new Map(jobs.map((j) => [j.id, j.streetId]));
      const streetIds = [...new Set(breakPlan(jobs, plan, activeDelay).conflicts.map((c) => street.get(c.withJobId)!))];
      return { delay: activeDelay, ...explainOptions(jobs, activeDelay, winterBan, futureJobs), streetIds };
    },
  );
}
