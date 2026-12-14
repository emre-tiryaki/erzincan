import { describe, expect, it } from 'vitest';
import { demoDelay, demoFutureJobs, demoJobs, demoStartDate, demoWinterBan } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';

const loadDemo = (app: ReturnType<typeof buildApp>) => app.inject({ method: 'POST', url: '/demo' });

describe('POST /demo', () => {
  it('puts the demo jobs on a real Erzincan street of an empty database, with the suggested delay', async () => {
    const app = buildApp({ logger: false });
    const res = await loadDemo(app);

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.jobs.map((j: { id: string }) => j.id)).toEqual(demoJobs.map((j) => j.id));
    expect(body.futureJobs.map((j: { id: string }) => j.id)).toEqual(demoFutureJobs.map((j) => j.id));
    expect(new Set([...body.jobs, ...body.futureJobs].map((j: { streetId: string }) => j.streetId))).toEqual(
      new Set(['fevzi-pasa-caddesi']),
    );
    expect(body.jobs.find((j: { id: string }) => j.id === 'icme-suyu').depthMeters).toBe(1.5);
    expect(body.suggestedDelay).toEqual(demoDelay);
    expect(body.winterBan).toEqual(demoWinterBan);
    expect(body.plan.jobs).toHaveLength(demoJobs.length);
    expect((await app.inject('/plan')).json()).toEqual(body);
  });

  it('runs the demo flow after loading: delay, then options', async () => {
    const app = buildApp({ logger: false });
    await loadDemo(app);
    expect((await app.inject({ method: 'POST', url: '/delay', payload: demoDelay })).statusCode).toBe(200);
    expect((await app.inject('/options')).json().options.length).toBeGreaterThan(0);
  });

  it('loads the demo start date and winter ban, so the README flow pushes work into spring', async () => {
    const app = buildApp({ logger: false });
    expect((await loadDemo(app)).json().startDate).toBe(demoStartDate);
    await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
    const { options } = (await app.inject('/options')).json();
    // Waiting (A) slips into spring; the rule-compliant C finishes before the ban.
    const winter = Object.fromEntries(options.map((o: { id: string; winterBan: boolean }) => [o.id, o.winterBan]));
    expect(winter).toMatchObject({ A: true, C: false });
    const { bands } = (await app.inject(`/breakpoints?jobId=${demoDelay.jobId}`)).json();
    expect(bands.find((b: { kind: string }) => b.kind === 'winter-ban').fromDays).toBe(10);
  });

  it('refuses with 409 in the common error shape when the database already has jobs', async () => {
    const app = buildApp({ logger: false });
    await loadDemo(app);
    const res = await loadDemo(app);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: { code: 'NOT_EMPTY', message: expect.any(String) } });
  });
});
