import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { buildInitialPlan } from '../../planner/src/planner.ts';
import { demoData, demoDelay, demoJobs } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';
import { createDemoStore } from './demo-store.ts';
import { resetRoutes } from './reset.ts';

describe('POST /reset', () => {
  it('clears the active delay in the store', async () => {
    const store = createDemoStore(':memory:', demoData);
    const app = Fastify();
    app.register(resetRoutes, { store });
    store.applyDelay(demoDelay);

    const res = await app.inject({ method: 'POST', url: '/reset' });

    expect(res.statusCode).toBe(200);
    expect(store.getState().activeDelay).toBeNull();
    await app.close();
    store.close();
  });

  it('returns the initial plan, the same as GET /plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });

    const res = await app.inject({ method: 'POST', url: '/reset' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ jobs: demoJobs, plan: buildInitialPlan(demoJobs) });
    expect(res.json()).toEqual((await app.inject({ method: 'GET', url: '/plan' })).json());
  });

  it('lets the demo be replayed without a restart', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const first = await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
    await app.inject({ method: 'POST', url: '/reset' });
    const second = await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });

    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual(first.json());
  });

  it('returns 404 in the common format for GET /reset', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/reset' });

    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
