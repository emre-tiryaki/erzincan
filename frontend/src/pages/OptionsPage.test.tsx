import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { explainOptions } from '../../../planner/src/planner.ts';
import { demoDelay, demoFutureJobs, demoJobs, demoWinterBan } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { dayDate } from '../demo-date.ts';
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

it('lists the four checked rules on a compliant option card', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay), streetIds: ['demo-sokak'] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );

  const card = within(screen.getByRole('article', { name: 'Seçenek A' }));
  expect(card.getByText('Kurallara uygun')).toBeVisible();
  expect(
    card.getByText('Acil arıza ertelenmez · Derin hat önce · Nihai asfalt en son · Bağlı iş, öncekinden sonra'),
  ).toBeVisible();
});

it('shows every violation message under the warning on the affected card', () => {
  const { options, excluded } = explainOptions(demoJobs, demoDelay);
  const option = options.find((candidate) => candidate.id === 'A')!;
  const violations = [
    { rule: 'deep-first', jobId: 'fiber', message: 'Sığ hat, derin hattan önce yapılıyor.' },
    { rule: 'dependency', jobId: 'fiber', message: 'Bağlı iş tamamlanmadan başlıyor.' },
  ] as const;
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage
        data={{ delay: demoDelay, options: [{ ...option, violations: [...violations] }], excluded, streetIds: ['demo-sokak'] }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );

  const card = within(screen.getByRole('article', { name: 'Seçenek A' }));
  const alert = within(card.getByRole('alert'));
  expect(alert.getByText('Teknik uygunluk doğrulanmadı')).toBeVisible();
  expect(alert.getAllByRole('listitem').map((item) => item.textContent)).toEqual(violations.map(({ message }) => message));
  expect(card.queryByText('Kurallara uygun')).toBeNull();
});

it('shows the last day to decide on every card but A', () => {
  const delay = { jobId: 'elektrik', days: 3 };
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage
        data={{ delay, ...explainOptions(demoJobs, delay, demoWinterBan, demoFutureJobs), streetIds: ['demo-sokak'] }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );
  const c = within(screen.getByRole('article', { name: 'Seçenek C' }));
  expect(c.getByText(`Son karar günü: ${dayDate(demoPlanFixture.startDate, 9)}`)).toBeVisible();
  expect(within(screen.getByRole('article', { name: 'Seçenek A' })).queryByText(/Son karar günü/)).toBeNull();
});

it('lets the user pick any option, keeping the recommended badge where it is', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage
        data={{ delay: demoDelay, ...explainOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs), streetIds: ['demo-sokak'] }}
        onReset={() => {}}
        resetting={false}
      />
    </PlanDataProvider>,
  );
  const b = within(screen.getByRole('article', { name: 'Seçenek B' }));
  const c = within(screen.getByRole('article', { name: 'Seçenek C' }));
  expect(screen.queryByText('Seçilen')).toBeNull();

  fireEvent.click(b.getByRole('button', { name: 'Bu seçeneği seç' }));

  expect(b.getByText('Seçilen')).toBeVisible();
  expect(b.getByRole('button', { name: 'Bu seçeneği seç' })).toHaveAttribute('aria-pressed', 'true');
  expect(c.getByText('Önerilen')).toBeVisible();
  expect(c.queryByText('Seçilen')).toBeNull();

  fireEvent.click(c.getByRole('button', { name: 'Bu seçeneği seç' }));
  expect(c.getByText('Seçilen')).toBeVisible();
  expect(b.queryByText('Seçilen')).toBeNull();
});
