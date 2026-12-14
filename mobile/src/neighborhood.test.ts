import { getPlan } from './shared.ts';
import { neighborhood, streetStatus, streetWorks } from './neighborhood.ts';

const today = new Date(2026, 11, 14);
const finish = getPlan().finishDay;

describe('streetWorks', () => {
  it('returns no works for a street without a plan', () => {
    expect(streetWorks('ali-kemali-caddesi', today).works).toEqual([]);
  });

  it('marks works before, during and after today', () => {
    const { works } = streetWorks('ordu-caddesi', today);
    const statuses = works.map((w) => w.status);
    expect(statuses).toContain('done');
    expect(statuses).toContain('active');
    expect(statuses).toContain('planned');
    expect(works.filter((w) => w.status === 'active')).toHaveLength(1);
  });

  it('keeps final asphalt last', () => {
    const { works } = streetWorks('fevzi-pasa-caddesi', today);
    expect(works.at(-1)?.job.finalAsphalt).toBe(true);
  });

  it('shows the water delay on the delayed street', () => {
    const s = streetWorks('fevzi-pasa-caddesi', today);
    expect(s.delayDays).toBeGreaterThan(0);
    expect(s.delayedJob?.id).toBe('icme-suyu');
  });

  it('reports no delay on an on-time street', () => {
    expect(streetWorks('ordu-caddesi', today).delayDays).toBe(0);
  });

  it('puts the asphalt date on the last plan day', () => {
    const s = streetWorks('halitpasa-caddesi', today);
    const first = s.works[0].start;
    expect(Math.round((s.finish.getTime() - first.getTime()) / 86_400_000)).toBe(finish - 1);
  });
});

describe('streetStatus', () => {
  it('is active, planned, done or none', () => {
    expect(streetStatus(streetWorks('ordu-caddesi', today))).toBe('active');
    expect(streetStatus(streetWorks('halitpasa-caddesi', today))).toBe('planned');
    expect(streetStatus(streetWorks('13-subat-caddesi', today))).toBe('done');
    expect(streetStatus(streetWorks('ali-kemali-caddesi', today))).toBe('none');
  });
});

describe('neighborhood', () => {
  it('lists only streets with works, active ones first', () => {
    const list = neighborhood(today);
    expect(list.every((s) => s.works.length > 0)).toBe(true);
    expect(streetStatus(list[0])).toBe('active');
    expect(streetStatus(list.at(-1)!)).toBe('done');
  });
});
