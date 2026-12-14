import { buildInitialPlan } from '../../planner/src/planner.ts';
import { demoAgencies, demoJobs, demoStreets } from '../../shared/demo-data.ts';
import type { Delay } from './domain/types.ts';

export function createDemoStore() {
  const jobs = structuredClone(demoJobs);
  const streets = structuredClone(demoStreets);
  const agencies = structuredClone(demoAgencies);
  const plan = buildInitialPlan(jobs);
  let activeDelay: Delay | null = null;

  return {
    getPlan() {
      return structuredClone({ jobs, plan });
    },
    getState() {
      return structuredClone({ streets, agencies, jobs, plan, activeDelay });
    },
    applyDelay(delay: Delay) {
      if (!jobs.some((job) => job.id === delay.jobId)) {
        throw new RangeError(`Unknown job: ${delay.jobId}`);
      }
      if (!Number.isSafeInteger(delay.days) || delay.days <= 0) {
        throw new RangeError('Delay days must be a positive integer');
      }
      activeDelay = { jobId: delay.jobId, days: delay.days };
    },
    reset() {
      activeDelay = null;
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
