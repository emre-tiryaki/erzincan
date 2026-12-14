// Test data shaped like the API responses, computed with the same planner the backend uses.
import { buildInitialPlan, generateOptions } from '../../planner/src/planner.ts';
import { demoAgencies, demoDelay, demoJobs, demoStreetScenarios } from '../../shared/demo-data.ts';
import type { ServerData } from './neighborhood.ts';

export const onTime: ServerData = {
  jobs: demoJobs,
  plan: buildInitialPlan(demoJobs),
  agencies: demoAgencies,
  streetScenarios: demoStreetScenarios,
  delay: null,
  options: [],
};

export const delayed: ServerData = { ...onTime, delay: demoDelay, options: generateOptions(demoJobs, demoDelay) };
