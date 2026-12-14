import { describe, expect, it } from 'vitest';
import { demoData, demoDelay, demoJobs } from '../../shared/test-data.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';
import { buildApp } from './app.ts';
import { breakPlan } from './delay.ts';
import type { Job, Plan } from './domain/types.ts';

const job = (id: string, streetId = 's1'): Job => ({
  id,
  streetId,
  agencyId: 'a',
  type: id,
  depth: 'deep',
  durationDays: 2,
  cost: 0,
  urgent: false,
});
const plan = (jobs: Plan['jobs']): Plan => ({ jobs, finishDay: 0, excavationCount: 0, cost: 0 });

describe('breakPlan', () => {
  const jobs = [job('a'), job('b'), job('c', 's2')];
  const initial = plan([
    { jobId: 'a', startDay: 0, endDay: 2 },
    { jobId: 'b', startDay: 2, endDay: 4 },
    { jobId: 'c', startDay: 2, endDay: 4 },
  ]);

  it('shifts only the delayed job and lists overlaps on the same street', () => {
    const result = breakPlan(jobs, initial, { jobId: 'a', days: 1 });

    expect(result.jobs).toEqual([
      { jobId: 'a', startDay: 1, endDay: 3 },
      { jobId: 'b', startDay: 2, endDay: 4 },
      { jobId: 'c', startDay: 2, endDay: 4 },
    ]);
    expect(result.conflicts).toEqual([{ jobId: 'a', withJobId: 'b' }]);
  });

  it('reports no conflict when the shifted job only touches the next one', () => {
    const result = breakPlan(
      jobs,
      plan([
        { jobId: 'a', startDay: 0, endDay: 2 },
        { jobId: 'b', startDay: 4, endDay: 6 },
      ]),
      {
        jobId: 'a',
        days: 2,
      },
    );

    expect(result.conflicts).toEqual([]);
  });
});

describe('POST /delay', () => {
  it('applies the demo delay and returns the broken plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.delay).toEqual(demoDelay);
    expect(body.jobs.find((s: { jobId: string }) => s.jobId === 'icme-suyu')).toEqual({
      jobId: 'icme-suyu',
      startDay: 7,
      endDay: 12,
    });
    expect(body.conflicts).toEqual([
      { jobId: 'icme-suyu', withJobId: 'kanalizasyon' },
      { jobId: 'icme-suyu', withJobId: 'elektrik' },
    ]);
  });

  it('returns every demo job in the broken plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const body = (await app.inject({ method: 'POST', url: '/delay', payload: demoDelay })).json();

    expect(body.jobs.map((s: { jobId: string }) => s.jobId).sort()).toEqual(demoJobs.map((j) => j.id).sort());
  });

  it('returns 400 for an urgent job and stores no delay: emergency repairs are never postponed', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/delay', payload: { jobId: 'dogalgaz-ariza', days: 3 } });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: { code: 'BAD_REQUEST', message: 'Urgent job cannot be delayed: dogalgaz-ariza' },
    });
    expect((await app.inject({ method: 'GET', url: '/options' })).json().delay).toBeNull();
  });

  it('returns 400 for an unknown job', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/delay', payload: { jobId: 'yok', days: 3 } });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: { code: 'BAD_REQUEST', message: 'Unknown job: yok' } });
  });

  it.each([
    ['negative days', { jobId: 'icme-suyu', days: -2 }],
    ['zero days', { jobId: 'icme-suyu', days: 0 }],
    ['fractional days', { jobId: 'icme-suyu', days: 1.5 }],
    ['days above the demo limit', { jobId: 'icme-suyu', days: MAX_DELAY_DAYS + 1 }],
    ['missing jobId', { days: 3 }],
    ['missing days', { jobId: 'icme-suyu' }],
  ])('returns 400 for %s', async (_, payload) => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/delay', payload });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});
