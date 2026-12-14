import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { explainOptions } from '../../../planner/src/planner.ts';
import { demoDelay, demoJobs } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { OptionsPage } from './OptionsPage.tsx';

it('names the street of the delayed job in the header', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay: demoDelay, options: [], excluded: [] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.getByRole('banner')).toHaveTextContent('Renkli Çakıl Sokağı · İçme suyu hattı gecikmesi: 6 gün');
});

it('explains why only one option is left', () => {
  const delay = { jobId: 'fiber', days: 3 };
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay, ...explainOptions(demoJobs, delay) }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  const why = screen.getByRole('list', { name: 'Neden tek seçenek?' });
  expect(why).toHaveTextContent(/^B: .+C: .+D: .+ileri tarihli iş yok\.$/);
});

it('does not explain when several options are left', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay) }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.queryByRole('list', { name: 'Neden tek seçenek?' })).toBeNull();
});
