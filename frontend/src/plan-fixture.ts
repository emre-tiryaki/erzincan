import { buildInitialPlan } from '../../planner/src/planner.ts';
import {
  demoAgencies, demoDelay, demoFutureJobs, demoJobs, demoStartDate, demoStreets,
} from '../../shared/test-data.ts';
import type { PlanData } from './api.ts';

export const demoPlanFixture: PlanData = {
  jobs: demoJobs,
  plan: buildInitialPlan(demoJobs),
  agencies: demoAgencies,
  streets: demoStreets,
  futureJobs: demoFutureJobs,
  startDate: demoStartDate,
  suggestedDelay: demoDelay,
};
