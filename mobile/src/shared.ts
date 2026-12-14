// The only bridge to the web app: the mobile app reuses its data layer, formatting and street data
// as-is, so both clients show the same plan. Swap happens in frontend/src/api.ts once the API exists.
export { defaultDelay, getBrokenPlan, getPlan, jobs, type Job, type Plan } from '../../frontend/src/api.ts';
export { depthLabel, jobIcon, jobTone, type Tone } from '../../frontend/src/format.ts';
export { roadById, roads, type Road } from '../../frontend/src/data/roads.ts';
