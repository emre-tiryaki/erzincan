import { describe, expect, it } from 'vitest';
import { buildInitialPlan } from '../../planner/src/planner.ts';
import { demoAgencies, demoDelay, demoJobs, demoStreets } from '../../shared/demo-data.ts';
import type { Job } from './domain/types.ts';

function missingDependencies(jobs: Job[]) {
  const ids = new Set(jobs.map((job) => job.id));
  return jobs.flatMap((job) => (job.dependsOn ?? []).filter((id) => !ids.has(id)));
}

describe('demo data', () => {
  it('references known streets, agencies, jobs and dependencies', () => {
    const streetIds = new Set(demoStreets.map((street) => street.id));
    const agencyIds = new Set(demoAgencies.map((agency) => agency.id));

    for (const job of demoJobs) {
      expect(streetIds.has(job.streetId)).toBe(true);
      expect(agencyIds.has(job.agencyId)).toBe(true);
    }
    expect(demoJobs.map((job) => job.id)).toContain(demoDelay.jobId);
    expect(missingDependencies(demoJobs)).toEqual([]);
  });

  it('detects a missing dependency in a test fixture', () => {
    const jobs = demoJobs.map((job) => (job.id === demoDelay.jobId ? { ...job, dependsOn: ['missing-job'] } : job));

    expect(missingDependencies(jobs)).toEqual(['missing-job']);
  });

  it('schedules final asphalt last on each demo street', () => {
    const plan = buildInitialPlan(demoJobs);

    for (const street of demoStreets) {
      const streetJobs = demoJobs.filter((job) => job.streetId === street.id);
      const asphalt = streetJobs.find((job) => job.finalAsphalt);
      const scheduledOnStreet = plan.jobs.filter((entry) => streetJobs.some((job) => job.id === entry.jobId));

      expect(asphalt).toBeDefined();
      expect(scheduledOnStreet.at(-1)?.jobId).toBe(asphalt?.id);
    }
  });

  it('preserves Turkish characters in street and agency display names', () => {
    for (const { name } of [...demoStreets, ...demoAgencies]) {
      expect(name).not.toMatch(/[?\uFFFD]/u);
    }
    expect(demoStreets[0].name).toContain('\u00C7ak\u0131l');
  });
});
