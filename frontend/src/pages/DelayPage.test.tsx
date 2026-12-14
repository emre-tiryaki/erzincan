import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { breakPlan } from '../../../backend/src/delay.ts';
import { buildInitialPlan, generateOptions } from '../../../planner/src/planner.ts';
import { demoDelay, demoWinterBan } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { DelayPage, DelayPanel } from './DelayPage.tsx';

function delayCard() {
  const summary = screen.getByRole('region', { name: 'Plan özeti' });
  return within(summary).getByText('Gecikme', { exact: true }).closest('article');
}

it.each([
  { ban: undefined, includeOptions: true, expected: 6 },
  { ban: demoWinterBan, includeOptions: true, expected: 97 },
  { ban: undefined, includeOptions: false, expected: 0 },
])('shows $expected days in the delay card', ({ ban, includeOptions, expected }) => {
  const { jobs } = demoPlanFixture;
  const plan = buildInitialPlan(jobs, ban);
  const impact = { delay: demoDelay, ...breakPlan(jobs, plan, demoDelay) };
  const options = includeOptions ? generateOptions(jobs, demoDelay, ban) : [];
  render(
    <PlanDataProvider value={{ ...demoPlanFixture, plan }}>
      <DelayPage replanned={{ pending: false, result: { impact, options } }} street={{ value: '', options: [], onChange() {} }} />
    </PlanDataProvider>,
  );

  expect(delayCard()).toHaveTextContent(`${expected} gün`);
  expect(screen.getByRole('alert', { name: 'Plan çakışmaları' })).toHaveTextContent('Kanalizasyon hattı');
});

it('shows the selected street delay even when the overall finish day stays the same', () => {
  const other = { id: 'diger-sokak', name: 'Diğer Sokak', lines: [] };
  const { jobs: demoJobs, streets } = demoPlanFixture;
  const jobs = [...demoJobs, { ...demoJobs[0], id: 'diger-is', streetId: other.id, durationDays: 30 }];
  const plan = buildInitialPlan(jobs);
  const impact = { delay: demoDelay, ...breakPlan(jobs, plan, demoDelay) };
  const options = generateOptions(jobs, demoDelay);
  const data = { ...demoPlanFixture, jobs, streets: [...streets, other], plan };
  const page = (value: string) => (
    <PlanDataProvider value={data}>
      <DelayPage replanned={{ pending: false, result: { impact, options } }} street={{ value, options: [], onChange() {} }} />
    </PlanDataProvider>
  );

  const { rerender } = render(page(''));
  expect(delayCard()).toHaveTextContent('0 gün');
  rerender(page(demoJobs[0].streetId));
  expect(delayCard()).toHaveTextContent('6 gün');
  rerender(page(other.id));
  expect(delayCard()).toHaveTextContent('0 gün');
});

it('does not offer urgent jobs for a delay: emergency repairs are never postponed', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <DelayPanel delay={demoDelay} streetId="" replanned={{ pending: false }} onChange={() => {}} onReplan={() => {}} />
    </PlanDataProvider>,
  );
  const jobs = screen.getAllByRole('option').map((o) => o.textContent);
  expect(jobs.some((t) => t?.startsWith('Doğalgaz arıza'))).toBe(false);
  expect(jobs.some((t) => t?.startsWith('İçme suyu hattı'))).toBe(true);
});

it('offers only the jobs of the selected street', () => {
  const other = { id: 'diger-sokak', name: 'Diğer Sokak', lines: [] };
  const data = {
    ...demoPlanFixture,
    streets: [...demoPlanFixture.streets, other],
    jobs: demoPlanFixture.jobs.map((j) => (j.id === 'fiber' ? { ...j, streetId: other.id } : j)),
  };
  const panel = (streetId: string) => (
    <PlanDataProvider value={data}>
      <DelayPanel delay={demoDelay} streetId={streetId} replanned={{ pending: false }} onChange={() => {}} onReplan={() => {}} />
    </PlanDataProvider>
  );
  const { rerender } = render(panel(other.id));
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringMatching(/^Fiber hat \(/)]);

  rerender(panel(''));
  expect(screen.getAllByRole('option').map((o) => o.textContent).some((t) => t?.startsWith('Fiber hat ('))).toBe(true);
  expect(screen.getAllByRole('option').length).toBeGreaterThan(1);
});
