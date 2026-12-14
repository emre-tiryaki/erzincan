import { describe, expect, it } from 'vitest';
import { buildInitialPlan } from '../../planner/src/planner.ts';
import {
  demoAgencies,
  demoData,
  demoDelay,
  demoFutureJobs,
  demoJobs,
  demoStartDate,
  demoStreets,
} from '../../shared/test-data.ts';
import { buildApp } from './app.ts';

describe('GET /plan', () => {
  it('returns the demo jobs and their initial plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/plan' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      jobs: demoJobs,
      plan: buildInitialPlan(demoJobs),
      streets: demoStreets,
      agencies: demoAgencies,
      futureJobs: demoFutureJobs,
      startDate: demoStartDate,
      suggestedDelay: demoDelay,
    });
  });

  it('returns each line job with its depth in meters', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const jobs = (await app.inject('/plan')).json().jobs as { id: string; depthMeters: number }[];
    expect(Object.fromEntries(jobs.map((j) => [j.id, j.depthMeters]))).toEqual({
      'dogalgaz-ariza': 0.8,
      'icme-suyu': 1.5,
      kanalizasyon: 2,
      elektrik: 1,
      fiber: 0.5,
      asfalt: 0.1,
    });
  });

  it('puts the final asphalt last in the returned plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const { jobs, plan } = (await app.inject({ method: 'GET', url: '/plan' })).json();

    const asphalt = jobs.find((j: { finalAsphalt?: boolean }) => j.finalAsphalt);
    expect(plan.jobs.at(-1).jobId).toBe(asphalt.id);
  });

  it('returns 404 in the common format for POST /plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/plan' });

    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
