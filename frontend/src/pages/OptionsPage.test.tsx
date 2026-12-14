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
      <OptionsPage data={{ delay: demoDelay, options: [], excluded: [], streetIds: [] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.getByRole('banner')).toHaveTextContent('Renkli Çakıl Sokağı · İçme suyu hattı gecikmesi: 6 gün');
});

it('explains why only one option is left', () => {
  const delay = { jobId: 'fiber', days: 3 };
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay, ...explainOptions(demoJobs, delay), streetIds: ['demo-sokak'] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  const why = screen.getByRole('list', { name: 'Neden tek seçenek?' });
  expect(why).toHaveTextContent(/^B: .+C: .+D: .+ileri tarihli iş yok\.$/);
});

it('does not explain when several options are left', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay), streetIds: ['demo-sokak'] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.queryByRole('list', { name: 'Neden tek seçenek?' })).toBeNull();
});

const twoStreets = {
  ...demoPlanFixture,
  streets: [...demoPlanFixture.streets, { id: 'b-sokak', name: 'B Sokağı', lines: [] }],
};

it('shows the options only under the street whose own plan has a conflict', () => {
  render(
    <PlanDataProvider value={twoStreets}>
      <OptionsPage data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay), streetIds: ['demo-sokak'] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  const street = screen.getByRole('region', { name: 'Renkli Çakıl Sokağı' });
  expect(within(street).getByRole('article', { name: 'Seçenek A' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'B Sokağı' })).toBeNull();
});

it('shows each conflicting street its options under its own name', () => {
  render(
    <PlanDataProvider value={twoStreets}>
      <OptionsPage
        data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay), streetIds: ['demo-sokak', 'b-sokak'] }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );
  for (const name of ['Renkli Çakıl Sokağı', 'B Sokağı'])
    expect(within(screen.getByRole('region', { name })).getByRole('article', { name: 'Seçenek A' })).toBeInTheDocument();
});

it('shows no option cards when no street plan has a conflict', () => {
  const delay = { jobId: 'asfalt', days: 3 };
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay, ...explainOptions(demoJobs, delay), streetIds: [] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.queryByRole('article')).toBeNull();
  expect(screen.getByText('Gecikme hiçbir sokağın planında çakışma oluşturmuyor; yeniden planlama gerekmiyor.')).toBeInTheDocument();
});

it('shows on the D card what doing the future job separately would cost', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage
        data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs), streetIds: ['demo-sokak'] }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );
  expect(within(screen.getByRole('article', { name: 'Seçenek D' })).getByText('Ayrı yapılsaydı +55.000 TL daha pahalı olurdu.')).toBeVisible();
  expect(within(screen.getByRole('article', { name: 'Seçenek C' })).queryByText(/Ayrı yapılsaydı/)).toBeNull();
});
