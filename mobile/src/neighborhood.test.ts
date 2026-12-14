import { generateOptions } from '../../planner/src/planner.ts';
import { demoDelay, demoFutureJobs } from '../../shared/test-data.ts';
import { delayed, onTime, quietStreet } from './fixtures.ts';
import { neighborhood, streetStatus, streetWorks } from './neighborhood.ts';

// The test plan starts on 9 November 2026 (day 0); 16 November is day 7.
const during = new Date(2026, 10, 16);
const before = new Date(2026, 10, 1);
const after = new Date(2026, 11, 14);
const street = 'demo-sokak';

describe('streetWorks', () => {
  it('returns no works for a street without jobs in the database', () => {
    expect(streetWorks(quietStreet.id, delayed, during).works).toEqual([]);
  });

  it('dates the works from the plan start date in the database', () => {
    const { works, finish } = streetWorks(street, onTime, during);
    expect(works[0].start).toEqual(new Date(2026, 10, 9));
    expect(finish).toEqual(new Date(2026, 10, 25)); // day 16, the last asphalt day
  });

  it('marks works before, during and after today', () => {
    const { works } = streetWorks(street, onTime, during);
    expect(works.map((w) => w.status)).toEqual(['done', 'done', 'active', 'planned', 'planned', 'planned']);
    expect(works[2].job.id).toBe('kanalizasyon');
  });

  it('keeps final asphalt last', () => {
    expect(streetWorks(street, delayed, during).works.at(-1)?.job.finalAsphalt).toBe(true);
  });

  it('shows option A shift of the street as the active delay', () => {
    const s = streetWorks(street, delayed, during);
    expect(s.delayDays).toBe(97); // final asphalt moves from day 17 to day 114 over the winter ban
    expect(s.delayedJob?.id).toBe('icme-suyu');
    expect(s.finish).toEqual(new Date(2027, 2, 2));
  });

  it('warns how many more days of delay push the street into the winter ban', () => {
    expect(streetWorks(street, onTime, during).daysToWinterBan).toBe(6); // asphalt ends day 17, ban starts day 22
    expect(streetWorks(street, { ...onTime, winterBan: undefined }, during).daysToWinterBan).toBeUndefined();
    expect(streetWorks(street, delayed, during).daysToWinterBan).toBeUndefined(); // already past the ban
    expect(streetWorks(street, onTime, after).daysToWinterBan).toBeUndefined(); // all works done
  });

  it('shows no delay while the server has none', () => {
    const s = streetWorks(street, onTime, during);
    expect(s.delayDays).toBe(0);
    expect(s.delayedJob).toBeUndefined();
  });
});

describe('later dated jobs', () => {
  it('lists a job with a planned day apart from the plan, dated from the plan start', () => {
    const s = streetWorks(street, onTime, during);
    expect(s.later).toMatchObject([{ job: { id: 'fiber-genisleme' }, status: 'planned' }]);
    expect(s.later[0].start).toEqual(new Date(2027, 3, 8)); // day 150
    expect(s.works.map((w) => w.job.id)).not.toContain('fiber-genisleme');
  });

  it('adds no delay and keeps the final asphalt date', () => {
    const s = streetWorks(street, onTime, during);
    expect(s.delayDays).toBe(0);
    expect(s.finish).toEqual(new Date(2026, 10, 25)); // final asphalt, not the later fiber job
  });

  it('lists a street with only a later dated job as planned', () => {
    const data = { ...onTime, jobs: [], plan: { ...onTime.plan, jobs: [] }, futureJobs: demoFutureJobs };
    const s = streetWorks(street, data, during);
    expect(s.delayDays).toBe(0);
    expect(streetStatus(s)).toBe('planned');
    expect(neighborhood(data, during).map((w) => w.road.id)).toEqual([street]);
  });

  it('shows six days of delay without a winter ban while listing separately scheduled work', () => {
    const options = generateOptions(onTime.jobs, demoDelay);
    const replanned = { ...onTime, delay: demoDelay, options };

    const result = streetWorks(street, replanned, during);
    expect(result.delayDays).toBe(6);
    expect(result.later.map((work) => work.job.id)).toContain('fiber-genisleme');
  });
});

describe('streetStatus', () => {
  it('is active, planned, done or none', () => {
    expect(streetStatus(streetWorks(street, onTime, during))).toBe('active');
    expect(streetStatus(streetWorks(street, onTime, before))).toBe('planned');
    expect(streetStatus(streetWorks(street, onTime, after))).toBe('planned'); // the later fiber job is still ahead
    expect(streetStatus(streetWorks(street, { ...onTime, futureJobs: [] }, after))).toBe('done');
    expect(streetStatus(streetWorks(quietStreet.id, onTime, during))).toBe('none');
  });
});

describe('neighborhood', () => {
  it('lists only database streets with works', () => {
    expect(neighborhood(onTime, during).map((s) => s.road.id)).toEqual([street]);
  });

  it('is empty when the database has no streets', () => {
    expect(neighborhood({ ...onTime, streets: [], jobs: [] }, during)).toEqual([]);
  });
});
