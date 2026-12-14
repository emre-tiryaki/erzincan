import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { demoDelay } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { DelayPanel } from './DelayPage.tsx';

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
