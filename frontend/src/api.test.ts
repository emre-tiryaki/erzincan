import { beforeEach, describe, expect, it } from 'vitest';
import { demoDelay as defaultDelay } from '../../shared/test-data.ts';
import { ApiError, brokenPlan, fetchOptions, fetchPlan, recommend, replan, resetDelay } from './api.ts';
import { useBackendFetch } from './backend-fetch.ts';

beforeEach(() => {
  useBackendFetch();
});

describe('api', () => {
  it('loads the jobs and the initial plan', async () => {
    const { jobs, plan } = await fetchPlan();
    expect(jobs.map((j) => j.id)).toContain('icme-suyu');
    expect(plan.finishDay).toBe(17);
  });

  it('has no options before a delay', async () => {
    expect(await fetchOptions()).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });
  });

  it('records the delay and returns the replanned options', async () => {
    const { impact, options } = await replan(defaultDelay);
    expect(impact.conflicts).toEqual([
      { jobId: 'icme-suyu', withJobId: 'kanalizasyon' },
      { jobId: 'icme-suyu', withJobId: 'elektrik' },
    ]);
    expect(options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect((await fetchOptions()).delay).toEqual(defaultDelay);
  });

  it('breaks the plan by keeping the order and waiting (option A)', async () => {
    const { options } = await replan(defaultDelay);
    expect(brokenPlan(options).finishDay).toBe(114);
    expect(options.find((option) => option.id === 'A')?.winterBan).toBe(true);
  });

  it('recommends the cheapest option without rule violations', async () => {
    const { options } = await replan(defaultDelay);
    const pick = options.find((o) => o.id === recommend(options))!;
    expect(pick.violations).toEqual([]);
    for (const o of options.filter((x) => !x.violations.length)) expect(pick.cost).toBeLessThanOrEqual(o.cost);
    expect(recommend(options)).not.toBe('B');
  });

  it('clears the delay on reset', async () => {
    await Promise.all([replan(defaultDelay), replan({ ...defaultDelay, days: 5 }), resetDelay()]);
    expect((await fetchOptions()).delay).toBeNull();
  });

  it('throws the API error code for a bad request', async () => {
    await expect(replan({ jobId: 'yok', days: 4 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(replan({ jobId: 'yok', days: 4 })).rejects.toBeInstanceOf(ApiError);
  });
});
