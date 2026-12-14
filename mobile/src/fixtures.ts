import { buildInitialPlan, generateOptions } from '../../planner/src/planner.ts';
import { demoAgencies, demoDelay, demoJobs, demoStreetScenarios } from '../../tests/planning-fixtures.ts';
import roadsFixture from '../../tests/roads-fixture.json';
import type { Road } from './shared.ts';
import type { ServerData } from './neighborhood.ts';

const roads: Road[] = roadsFixture.map((road) => ({ ...road, highway: 'residential', lines: road.lines as Road['lines'] }));
const plan = buildInitialPlan(demoJobs);

export const demoLocation: [number, number] = [39.74603, 39.50055];
export const onTime: ServerData = {
  roads,
  agencies: demoAgencies,
  permitAreas: [{
    roadId: 'fevzi-pasa-caddesi',
    polygon: [[39.7454, 39.491], [39.7454, 39.5042], [39.747, 39.5042], [39.747, 39.491]],
  }],
  plans: demoStreetScenarios.map((scenario) => ({
    road: roads.find((road) => road.id === scenario.roadId)!,
    delay: null,
    data: {
      jobs: demoJobs, plan, futureJobs: [], agencies: demoAgencies, streets: [],
      suggestedDelay: demoDelay, streetScenarios: [],
      startDate: new Date(Date.UTC(2026, 11, 14 - scenario.startedDaysAgo)).toISOString().slice(0, 10),
    },
  })),
};

const optionA = generateOptions(demoJobs, demoDelay).find((option) => option.id === 'A')!;
export const delayed: ServerData = {
  ...onTime,
  plans: onTime.plans.map((entry) => entry.road.id === 'fevzi-pasa-caddesi'
    ? { ...entry, delay: demoDelay, data: { ...entry.data, publishedPlan: optionA.plan } }
    : entry),
};
