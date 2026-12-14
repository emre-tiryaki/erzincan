import { afterEach, describe, expect, it } from 'vitest';
import { demoAgencies, demoDelay, demoJobs, demoStreets } from '../../tests/planning-fixtures.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';
import { createDemoStore } from './demo-store.ts';

describe('demo store', () => {
  const stores: ReturnType<typeof createDemoStore>[] = [];
  const openStore = () => {
    const store = createDemoStore();
    stores.push(store);
    return store;
  };
  afterEach(() => {
    for (const store of stores.splice(0)) store.close();
  });

  it('loads the initial plan, records the demo delay, and resets to the initial state', () => {
    const store = openStore();
    const initial = store.getState();
    const initialResponse = store.getPlan();

    expect(initial).toMatchObject({
      streets: demoStreets,
      agencies: demoAgencies,
      jobs: demoJobs,
      activeDelay: null,
    });
    expect(initial.plan.jobs.map((job) => job.jobId).sort()).toEqual(demoJobs.map((job) => job.id).sort());
    expect(initialResponse).toMatchObject({ jobs: demoJobs, plan: initial.plan });

    store.applyDelay(demoDelay);
    expect(store.getState()).toEqual({ ...initial, activeDelay: demoDelay, delays: [demoDelay] });
    expect(store.getPlan()).toEqual(initialResponse);

    store.reset();
    expect(store.getState()).toEqual(initial);
  });

  it('replaces the active delay on a second valid update', () => {
    const store = openStore();
    const nextDelay = { jobId: 'fiber', days: 3 };

    store.applyDelay(demoDelay);
    store.applyDelay(nextDelay);

    expect(store.getState().activeDelay).toEqual(nextDelay);
  });

  it.each([
    { jobId: 'missing-job', days: 3 },
    { jobId: demoDelay.jobId, days: 0 },
    { jobId: demoDelay.jobId, days: -1 },
    { jobId: demoDelay.jobId, days: 1.5 },
    { jobId: demoDelay.jobId, days: MAX_DELAY_DAYS + 1 },
    { jobId: demoDelay.jobId, days: Number.MAX_SAFE_INTEGER + 1 },
  ])('rejects $jobId with $days days and preserves the current state', (invalidDelay) => {
    const store = openStore();
    store.applyDelay(demoDelay);
    const before = store.getState();

    expect(() => store.applyDelay(invalidDelay)).toThrow(RangeError);
    expect(store.getState()).toEqual(before);
  });

  it('keeps separate store instances and their snapshots isolated', () => {
    const store = openStore();
    const otherStore = openStore();
    const delay = { ...demoDelay };
    const initial = otherStore.getState();

    store.applyDelay(delay);
    delay.days++;
    store.getState().streets[0].name = 'Changed street';
    store.getPlan().jobs[0].durationDays++;

    expect(store.getState()).toEqual({ ...initial, activeDelay: demoDelay, delays: [demoDelay] });
    expect(otherStore.getState()).toEqual(initial);
  });
});
