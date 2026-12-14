import { buildInitialPlan } from '../../planner/src/planner.ts';
import { demoAgencies, demoJobs, demoStreets } from '../../shared/demo-data.ts';
import type { Delay } from './domain/types.ts';
import { isValidDelayDays, MAX_DELAY_DAYS } from '../../shared/types.ts';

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
      if (!isValidDelayDays(delay.days)) {
        throw new RangeError(`Delay days must be an integer from 1 to ${MAX_DELAY_DAYS}`);
      }
      activeDelay = { jobId: delay.jobId, days: delay.days };
    },
    reset() {
      activeDelay = null;
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
