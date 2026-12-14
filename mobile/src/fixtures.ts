// Test data shaped like the API responses, computed with the same planner the backend uses.
import { buildInitialPlan, generateOptions } from '../../planner/src/planner.ts';
import {
  demoAgencies,
  demoDelay,
  demoFutureJobs,
  demoJobs,
  demoStartDate,
  demoStreets,
  demoWinterBan,
} from '../../shared/test-data.ts';
import type { ServerData } from './neighborhood.ts';

// A street in the database with no jobs on it.
export const quietStreet = { id: 'sessiz-sokak', name: 'Sessiz Sokak', lines: [[[39.75, 39.49], [39.751, 39.49]]] as [number, number][][] };

export const onTime: ServerData = {
  jobs: demoJobs,
  plan: buildInitialPlan(demoJobs, demoWinterBan),
  futureJobs: demoFutureJobs,
  agencies: demoAgencies,
  streets: [...demoStreets, quietStreet],
  startDate: demoStartDate,
  winterBan: demoWinterBan,
  delay: null,
  options: [],
};

export const delayed: ServerData = {
  ...onTime,
  delay: demoDelay,
  options: generateOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs),
};
