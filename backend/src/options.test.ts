import { describe, expect, it } from 'vitest';
import { explainOptions } from '../../planner/src/planner.ts';
import { demoData, demoDelay, demoFutureJobs, demoJobs, demoWinterBan } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';
import type { Option } from './domain/types.ts';

async function optionsAfterDemoDelay() {
  const app = buildApp({ logger: false }, ':memory:', demoData);
  await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
  return app.inject({ method: 'GET', url: '/options' });
}

describe('GET /options', () => {
  it('returns no options and a null delay before any delay', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/options' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });
  });

  it('returns the planner options for the active delay', async () => {
    const res = await optionsAfterDemoDelay();

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      delay: demoDelay,
      ...explainOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs),
      streetIds: ['demo-sokak'],
    });
  });

  it('lists no street when the delay breaks no street plan', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    await app.inject({ method: 'POST', url: '/delay', payload: { jobId: 'asfalt', days: 3 } });
    const res = await app.inject({ method: 'GET', url: '/options' });

    expect(res.statusCode).toBe(200);
    expect(res.json().streetIds).toEqual([]);
  });

  it('lists each candidate left out with its reason', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    await app.inject({ method: 'POST', url: '/delay', payload: { jobId: 'fiber', days: 3 } });
    const { options, excluded } = (await app.inject({ method: 'GET', url: '/options' })).json();

    expect(options.map((o: Option) => o.id)).toEqual(['A', 'D']);
    expect(excluded).toEqual([
      { id: 'B', reason: expect.stringMatching(/\S/) },
      { id: 'C', reason: expect.stringMatching(/\S/) },
    ]);
  });

  it('returns at least two options, each with finish day, delay days, digs, cost and rationale', async () => {
    const { options } = (await optionsAfterDemoDelay()).json() as { options: Option[] };

    expect(options.length).toBeGreaterThanOrEqual(2);
    for (const o of options) {
      expect(o).toMatchObject({
        finishDay: expect.any(Number),
        delayDays: expect.any(Number),
        excavationCount: expect.any(Number),
        cost: expect.any(Number),
        rationale: expect.stringMatching(/\S/),
      });
    }
  });

  it('reports the real delay when the delay pushes work into the winter ban', async () => {
    const { options } = (await optionsAfterDemoDelay()).json() as { options: Option[] };
    const a = options.find((o) => o.id === 'A')!;

    expect(a.winterBan).toBe(true);
    expect(a.delayDays).toBeGreaterThanOrEqual(90); // not 6 days: work waits until spring
    expect(a.rationale).toMatch(/kış yasağına girdi/);
    expect(options.find((o) => o.id === 'B')!.winterBan).toBe(false);
  });

  it('returns the last day to decide on every option but A', async () => {
    const { options } = (await optionsAfterDemoDelay()).json() as { options: Option[] };

    expect(options.map((o) => [o.id, o.decideBy])).toEqual([
      ['A', undefined],
      ['B', 0],
      ['C', 0],
      ['D', 0],
    ]);
  });

  it('offers to pull the future fiber job forward into the same trench (D)', async () => {
    const { options } = (await optionsAfterDemoDelay()).json() as { options: Option[] };
    const c = options.find((o) => o.id === 'C')!;
    const d = options.find((o) => o.id === 'D')!;

    expect(d.plan.jobs.map((s) => s.jobId)).toContain('fiber-genisleme');
    expect(d.excavationCount).toBe(c.excavationCount); // the fiber's own dig is saved
    expect(d.rationale).toMatch(/1 kazı ve [\d.]+ TL tasarruf/);
    expect(d.savings).toBe(55_000);
    expect(options.filter((o) => o.id !== 'D').map((o) => o.savings)).toEqual([undefined, undefined, undefined]);
  });

  it('keeps the scheduling rules in every option', async () => {
    const { options } = (await optionsAfterDemoDelay()).json() as { options: Option[] };
    const urgent = demoJobs.find((j) => j.urgent)!;
    const asphalt = demoJobs.find((j) => j.finalAsphalt)!;

    for (const o of options) {
      expect(o.plan.jobs.find((s) => s.jobId === urgent.id)!.startDay).toBe(0); // emergency repair is never postponed
      expect(o.plan.jobs.at(-1)!.jobId).toBe(asphalt.id); // final asphalt is last
      // deep-first may only be relaxed by the unverified option B
      expect(o.violations.every((v) => o.id === 'B' && v.rule === 'deep-first')).toBe(true);
    }
  });

  it('returns no options again after a reset', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
    await app.inject({ method: 'POST', url: '/reset' });

    expect((await app.inject({ method: 'GET', url: '/options' })).json()).toEqual({
      delay: null,
      options: [],
      excluded: [],
      streetIds: [],
    });
  });

  it('returns 404 in the common format for POST /options', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'POST', url: '/options' });

    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
