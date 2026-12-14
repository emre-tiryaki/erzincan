// The only bridge to the web app: the mobile app reuses its API client, formatting and street data
// as-is, so both clients talk to the same backend the same way.
export {
  agencyName,
  brokenPlan,
  fetchOptions,
  fetchPlan,
  setApiBase,
  type Agency,
  type Delay,
  type Job,
  type Option,
  type Plan,
  type PlanData,
} from '../../frontend/src/api.ts';
export { jobTone, type Tone } from '../../frontend/src/format.ts';
export { roadById, roads, type Road } from '../../frontend/src/data/roads.ts';
