import { describe, expect, it } from 'vitest';
import { demoData, demoDelay } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';

const job = {
  streetId: 'fevzi-pasa-caddesi',
  agencyName: 'Erzincan Belediyesi',
  type: 'İçme suyu hattı',
  depth: 'deep',
  durationDays: 5,
  cost: 300000,
  urgent: false,
};

const post = (app: ReturnType<typeof buildApp>, payload: object) =>
  app.inject({ method: 'POST', url: '/jobs', payload });

it.each(['/jobs', '/jobs/preview'])(
  '%s rejects an unschedulable future job and leaves options available',
  async (url) => {
    const app = buildApp({ logger: false });
    try {
      const demo = await app.inject({ method: 'POST', url: '/demo' });
      expect(demo.statusCode).toBe(200);
      const before = demo.json();
      const asphalt = { ...job, type: 'Nihai asfalt', depth: 'surface', finalAsphalt: true, plannedDay: 150 };

      const res = await app.inject({ method: 'POST', url, payload: asphalt });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect((await app.inject('/plan')).json()).toEqual(before);
      expect((await app.inject({ method: 'POST', url: '/delay', payload: demoDelay })).statusCode).toBe(200);
      const options = await app.inject('/options');
      expect(options.statusCode).toBe(200);
      expect(options.json().options).toContainEqual(expect.objectContaining({ id: 'D' }));
    } finally {
      await app.close();
    }
  },
);

describe('POST /jobs', () => {
  it('keeps the line depth in meters', async () => {
    const app = buildApp({ logger: false });
    const res = await post(app, { ...job, depthMeters: 1.5 });
    expect(res.statusCode).toBe(201);
    expect(res.json().jobs[0].depthMeters).toBe(1.5);
    expect((await post(app, { ...job, depthMeters: -1 })).statusCode).toBe(400);
  });

  it('records a job on a real street, creates its agency and plans it', async () => {
    const app = buildApp({ logger: false });
    const res = await post(app, job);

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.agencies).toEqual([{ id: 'erzincan-belediyesi', name: 'Erzincan Belediyesi' }]);
    expect(body.jobs).toEqual([
      {
        id: 'icme-suyu-hatti',
        streetId: 'fevzi-pasa-caddesi',
        agencyId: 'erzincan-belediyesi',
        type: 'İçme suyu hattı',
        depth: 'deep',
        durationDays: 5,
        cost: 300000,
        urgent: false,
      },
    ]);
    expect(body.plan.jobs).toEqual([{ jobId: 'icme-suyu-hatti', startDay: 0, endDay: 5 }]);
    expect((await app.inject('/plan')).json()).toEqual(body);
  });

  it('gives each job a unique id and reuses an agency with the same name', async () => {
    const app = buildApp({ logger: false });
    await post(app, job);
    const body = (await post(app, { ...job, finalAsphalt: false })).json();

    expect(body.jobs.map((j: { id: string }) => j.id)).toEqual(['icme-suyu-hatti', 'icme-suyu-hatti-2']);
    expect(body.agencies).toHaveLength(1);
  });

  it('reuses one agency for names that differ only in case', async () => {
    const app = buildApp({ logger: false });
    await post(app, { ...job, agencyName: 'ASKİ' });
    const body = (await post(app, { ...job, agencyName: 'Aski' })).json();

    expect(body.agencies).toHaveLength(1);
  });

  it('keeps a job with a start day out of the initial plan as a later dated job', async () => {
    const app = buildApp({ logger: false });
    const body = (await post(app, { ...job, plannedDay: 30 })).json();

    expect(body.jobs).toEqual([]);
    expect(body.futureJobs).toMatchObject([{ id: 'icme-suyu-hatti', plannedDay: 30 }]);
  });

  it('plans a job with a chosen start date in the initial plan, not as a later dated job', async () => {
    const app = buildApp({ logger: false });
    const repair = {
      ...job,
      type: 'Doğalgaz arıza onarımı',
      depth: 'shallow',
      durationDays: 1,
      cost: 20000,
      urgent: true,
    };
    const fiber = { ...job, type: 'Fiber hat', depth: 'shallow', durationDays: 2, cost: 60000 };
    await post(app, repair);
    expect((await post(app, { ...fiber, earliestDay: 1 })).statusCode).toBe(201);
    const body = (await app.inject('/plan')).json();

    expect(body.futureJobs).toEqual([]);
    expect(body.jobs.at(-1)).toMatchObject({ id: 'fiber-hat', earliestDay: 1 });
    expect(body.plan.jobs).toEqual([
      { jobId: 'dogalgaz-ariza-onarimi', startDay: 0, endDay: 1 },
      { jobId: 'fiber-hat', startDay: 1, endDay: 3 },
    ]);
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
      })
    ).json();

    expect(body.jobs.at(-1)).toMatchObject({ id: 'nihai-asfalt', urgent: true, finalAsphalt: true });
  });

  it('rejects a job the planner cannot schedule and keeps the plan working', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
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
    { earliestDay: -1 },
  ])('rejects an invalid job %o', async (change) => {
    const res = await post(buildApp({ logger: false }), { ...job, ...change });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /jobs/preview', () => {
  const preview = (app: ReturnType<typeof buildApp>, payload: object) =>
    app.inject({ method: 'POST', url: '/jobs/preview', payload });

  it('tells where the job would start and which jobs it would shift, without saving it', async () => {
    const app = buildApp({ logger: false });
    const fiber = { ...job, type: 'Fiber hat', depth: 'shallow', durationDays: 2, cost: 60000 };
    await post(app, fiber);
    const before = (await app.inject('/plan')).json();
    const res = await preview(app, { ...job, earliestDay: 0 });

    expect(res.statusCode).toBe(200);
    // Deep lines go first: the water line takes day 0 and pushes the fiber line back.
    expect(res.json()).toEqual({
      startDay: 0,
      endDay: 5,
      shifted: [{ jobId: 'fiber-hat', fromDay: 0, toDay: 5 }],
    });
    expect((await app.inject('/plan')).json()).toEqual(before);
  });

  it('starts the job later than the chosen day when the street is busy', async () => {
    const app = buildApp({ logger: false });
    await post(app, job);
    const res = await preview(app, { ...job, type: 'Kanalizasyon hattı', earliestDay: 2 });

    expect(res.json()).toEqual({ startDay: 5, endDay: 10, shifted: [] });
  });

  it('keeps a later dated job on its own day', async () => {
    const res = await preview(buildApp({ logger: false }), { ...job, plannedDay: 30 });

    expect(res.json()).toEqual({ startDay: 30, endDay: 35, shifted: [] });
  });

  it('rejects a job the planner cannot schedule and an invalid job', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const asphalt = { ...job, streetId: 'demo-sokak', type: 'Nihai asfalt', depth: 'surface', finalAsphalt: true };

    expect((await preview(app, asphalt)).json().error.code).toBe('BAD_REQUEST');
    expect((await preview(app, { ...job, durationDays: 0 })).json().error.code).toBe('VALIDATION_ERROR');
    expect((await preview(app, { ...job, streetId: 'yok-sokak' })).statusCode).toBe(400);
  });
});
