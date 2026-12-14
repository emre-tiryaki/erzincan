import { describe, expect, it } from 'vitest';
import { demoFutureJobs, demoJobs } from '../../../tests/planning-fixtures.ts';
import { BLOCK, streetModel } from './street-model.ts';

const jobs = [...demoJobs, ...demoFutureJobs];

describe('streetModel', () => {
  it('lays every line of the street except the asphalt at its real depth', () => {
    const { pipes } = streetModel(jobs);
    expect(Object.fromEntries(pipes.map((p) => [p.job.id, p.depth]))).toEqual({
      'dogalgaz-ariza': 0.8,
      'icme-suyu': 1.5,
      kanalizasyon: 2,
      elektrik: 1,
      fiber: 0.5,
      'fiber-genisleme': 0.5,
    });
    for (const p of pipes) expect(p.depth + p.radius).toBeLessThanOrEqual(BLOCK.depth);
  });

  it('skips lines recorded without a depth', () => {
    const { pipes } = streetModel([{ ...demoJobs[1], depthMeters: undefined }]);
    expect(pipes).toEqual([]);
  });

  it('spreads the lines across the street so they do not overlap', () => {
    const xs = streetModel(jobs).pipes.map((p) => p.x);
    expect(new Set(xs).size).toBe(xs.length);
    for (const x of xs) expect(Math.abs(x)).toBeLessThan(BLOCK.width / 2);
  });

  it('marks gas and electricity as a depth conflict, the rest as clear', () => {
    const red = streetModel(jobs).pipes.filter((p) => p.conflicts.length).map((p) => p.job.id);
    expect(red.sort()).toEqual(['dogalgaz-ariza', 'elektrik']);
  });

  it('marks later dated jobs', () => {
    const { pipes } = streetModel(jobs);
    expect(pipes.filter((p) => p.future).map((p) => p.job.id)).toEqual(['fiber-genisleme']);
  });
});
