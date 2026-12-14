import { describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';

const job = {
  streetId: 'demo-sokak',
  agencyName: 'Erzincan Belediyesi',
  type: 'İçme suyu hattı',
  depth: 'deep',
  durationDays: 5,
  cost: 300000,
  urgent: false,
};

const post = (app: ReturnType<typeof buildApp>, payload: object) =>
  app.inject({ method: 'POST', url: '/jobs', payload });

describe('POST /jobs', () => {
  it('keeps the line depth in meters', async () => {
    const app = buildApp({ logger: false });
    const res = await post(app, { ...job, depthMeters: 1.5 });
    expect(res.statusCode).toBe(201);
    expect(res.json().jobs.at(-1).depthMeters).toBe(1.5);
    expect((await post(app, { ...job, depthMeters: -1 })).statusCode).toBe(400);
  });

  it('records a job on a real street, creates its agency and plans it', async () => {
    const app = buildApp({ logger: false });
    const res = await post(app, job);

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.agencies).toContainEqual({ id: 'erzincan-belediyesi', name: 'Erzincan Belediyesi' });
    expect(body.jobs.at(-1)).toMatchObject({
      streetId: 'demo-sokak',
      agencyId: 'erzincan-belediyesi',
      type: job.type,
      depth: 'deep',
      durationDays: 5,
      cost: 300000,
      urgent: false,
    });
    expect(body.plan.jobs).toContainEqual(expect.objectContaining({ jobId: body.jobs.at(-1).id }));
    expect((await app.inject('/plan')).json()).toEqual(body);
  });

  it('gives each job a unique id and reuses an agency with the same name', async () => {
    const app = buildApp({ logger: false });
    await post(app, job);
    const body = (await post(app, { ...job, finalAsphalt: false })).json();

    const created = body.jobs.slice(-2);
    expect(created[0].id).not.toBe(created[1].id);
    expect(body.agencies.filter((a: { id: string }) => a.id === 'erzincan-belediyesi')).toHaveLength(1);
  });

  it('reuses one agency for names that differ only in case', async () => {
    const app = buildApp({ logger: false });
    await post(app, { ...job, agencyName: 'ASKİ' });
    const body = (await post(app, { ...job, agencyName: 'Aski' })).json();

    expect(body.agencies.filter((a: { id: string }) => a.id === 'aski')).toHaveLength(1);
  });

  it('keeps a job with a start day out of the initial plan as a later dated job', async () => {
    const app = buildApp({ logger: false });
    const body = (await post(app, { ...job, plannedDay: 30 })).json();

    expect(body.futureJobs.at(-1)).toMatchObject({ plannedDay: 30 });
    expect(body.jobs.map((j: { id: string }) => j.id)).not.toContain(body.futureJobs.at(-1).id);
  });

  it('stores final asphalt and urgent flags', async () => {
    const app = buildApp({ logger: false });
    const body = (
      await post(app, {
        ...job,
        type: 'Nihai asfalt',
        depth: 'surface',
        urgent: true,
        finalAsphalt: true,
        plannedDay: 45,
      })
    ).json();

    expect(body.futureJobs.at(-1)).toMatchObject({ urgent: true, finalAsphalt: true });
  });

  it('rejects a job the planner cannot schedule and keeps the plan working', async () => {
    const app = buildApp({ logger: false });
    const before = (await app.inject('/plan')).json();
    const asphalt = { ...job, streetId: 'demo-sokak', type: 'Nihai asfalt', depth: 'surface', finalAsphalt: true };
    const res = await post(app, asphalt);

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('BAD_REQUEST');
    expect((await app.inject('/plan')).json()).toEqual(before);
  });

  it('rejects an unknown street', async () => {
    const res = await post(buildApp({ logger: false }), { ...job, streetId: 'yok-sokak' });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toEqual({ code: 'BAD_REQUEST', message: 'Unknown street: yok-sokak' });
  });

  it.each([
    { durationDays: 0 },
    { cost: -1 },
    { depth: 'very-deep' },
    { type: '' },
    { agencyName: '' },
    { plannedDay: -1 },
  ])('rejects an invalid job %o', async (change) => {
    const res = await post(buildApp({ logger: false }), { ...job, ...change });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});
