import { describe, expect, it } from 'vitest';
import { demoJobs } from '../../../shared/demo-data.ts';
import { BLOCK, streetModel } from './street-model.ts';

describe('streetModel', () => {
  it('lays every demo line except the asphalt at its real depth', () => {
    const { pipes } = streetModel(demoJobs, []);
    expect(Object.fromEntries(pipes.map((p) => [p.job.id, p.depth]))).toEqual({
      'dogalgaz-ariza': 0.8,
      'icme-suyu': 1.5,
      kanalizasyon: 2,
      elektrik: 1,
      fiber: 0.5,
    });
    for (const p of pipes) expect(p.depth + p.radius).toBeLessThanOrEqual(BLOCK.depth);
  });

  it('spreads the lines across the street so they do not overlap', () => {
    const xs = streetModel(demoJobs, []).pipes.map((p) => p.x);
    expect(new Set(xs).size).toBe(xs.length);
    for (const x of xs) expect(Math.abs(x)).toBeLessThan(BLOCK.width / 2);
  });

  it('marks gas and electricity as a depth conflict, the rest as clear', () => {
    const { pipes } = streetModel(demoJobs, []);
    const red = pipes.filter((p) => p.conflicts.length).map((p) => p.job.id);
    expect(red.sort()).toEqual(['dogalgaz-ariza', 'elektrik']);
  });

  it('marks the jobs assigned to this street as planned digs', () => {
    const { pipes } = streetModel(demoJobs, ['fiber']);
    expect(pipes.filter((p) => p.planned).map((p) => p.job.id)).toEqual(['fiber']);
  });
});
