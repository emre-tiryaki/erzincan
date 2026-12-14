import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { explainOptions } from '../../../planner/src/planner.ts';
import { demoDelay, demoFutureJobs, demoJobs, demoWinterBan } from '../../../shared/test-data.ts';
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

it('shows on the D card what doing the future job separately would cost', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage
        data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs) }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );
  expect(within(screen.getByRole('article', { name: 'Seçenek D' })).getByText('Ayrı yapılsaydı +55.000 TL daha pahalı olurdu.')).toBeVisible();
  expect(within(screen.getByRole('article', { name: 'Seçenek C' })).queryByText(/Ayrı yapılsaydı/)).toBeNull();
});

it('lists the rules a compliant option follows, and on a non-compliant one the rule it bends', () => {
  const data = { delay: demoDelay, ...explainOptions(demoJobs, demoDelay) };
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={data} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  const rules = 'Acil arıza ertelenmez · Derin hat önce · Nihai asfalt en son · Bağlı iş, öncekinden sonra';
  expect(within(screen.getByRole('article', { name: 'Seçenek C' })).getByText(rules)).toBeVisible();
  const b = within(screen.getByRole('article', { name: 'Seçenek B' }));
  expect(b.queryByText(rules)).toBeNull();
  const bent = data.options.find((o) => o.id === 'B')!.violations[0].message;
  expect(b.getByRole('alert')).toHaveTextContent(bent);
});
