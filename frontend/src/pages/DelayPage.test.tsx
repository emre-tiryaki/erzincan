import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { demoDelay } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { DelayPanel } from './DelayPage.tsx';

it('does not offer urgent jobs for a delay: emergency repairs are never postponed', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <DelayPanel delay={demoDelay} replanned={{ pending: false }} onChange={() => {}} onReplan={() => {}} />
    </PlanDataProvider>,
  );
  const jobs = screen.getAllByRole('option').map((o) => o.textContent);
  expect(jobs.some((t) => t?.startsWith('Doğalgaz arıza'))).toBe(false);
  expect(jobs.some((t) => t?.startsWith('İçme suyu hattı'))).toBe(true);
});
