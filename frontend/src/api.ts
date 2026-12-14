// Data source for the UI. The backend API is not ready yet, so this calls the
// planner module directly. Swap these functions for HTTP calls once /plan,
// /delay and /options exist; the components only depend on this file.
import { buildInitialPlan, generateOptions } from '../../planner/src/planner.ts';
import { demoDelay, demoJobs } from '../../planner/src/demo-data.ts';
import type { Delay, Job, Option, Plan } from '../../planner/src/types.ts';

export type { Delay, Job, Option, Plan };

export const jobs: Job[] = demoJobs;
export const defaultDelay: Delay = demoDelay;

export const getPlan = (): Plan => buildInitialPlan(jobs);

export const getOptions = (delay: Delay): Option[] => generateOptions(jobs, delay);

// The plan as it breaks when nothing is re-planned: keep the order and wait (option A).
export const getBrokenPlan = (delay: Delay): Plan => {
  const options = getOptions(delay);
  return (options.find((o) => o.id === 'A') ?? options[0]).plan;
};

// Recommend the cheapest option that breaks no rule. Only a suggestion; AYKOME decides.
export const recommend = (options: Option[]): Option['id'] | undefined =>
  options.filter((o) => o.violations.length === 0).sort((a, b) => a.cost - b.cost)[0]?.id;
