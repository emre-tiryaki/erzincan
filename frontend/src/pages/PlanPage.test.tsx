import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { PlanPage } from './PlanPage.tsx';

it('draws a later dated job as its own row in the plan Gantt', () => {
  render(<PlanDataProvider value={demoPlanFixture}><PlanPage /></PlanDataProvider>);
  const row = screen.getByRole('row', { name: 'Fiber hat genişletme: gün 150–152' });
  expect(row).toHaveTextContent('İleri tarihli · ayrı kazı');
  expect(screen.getByText('İleri tarihli (ayrı kazı)')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'İleri tarihli işler' })).toBeNull();
});

const twoStreets = {
  ...demoPlanFixture,
  streets: [...demoPlanFixture.streets, { id: 'ikinci-sokak', name: 'Mavi Taş Sokağı', lines: [] }],
  jobs: demoPlanFixture.jobs.map((j) => (j.id === 'icme-suyu' ? { ...j, streetId: 'ikinci-sokak' } : j)),
};

it('names the street of each Gantt row and the streets with work in the header', () => {
  render(<PlanDataProvider value={twoStreets}><PlanPage /></PlanDataProvider>);
  expect(screen.getByRole('row', { name: /İçme suyu hattı/ })).toHaveTextContent('Mavi Taş Sokağı');
  expect(screen.getByRole('row', { name: /Doğalgaz arıza/ })).toHaveTextContent('Renkli Çakıl Sokağı');
  expect(screen.getByText('2 sokak: Renkli Çakıl Sokağı, Mavi Taş Sokağı')).toBeInTheDocument();
});

it('names the only street with work even when the database has other streets', () => {
  const data = { ...demoPlanFixture, streets: [...demoPlanFixture.streets, { id: 'bos-sokak', name: 'Boş Sokak', lines: [] }] };
  render(<PlanDataProvider value={data}><PlanPage /></PlanDataProvider>);
  expect(screen.getByRole('banner')).toHaveTextContent('Renkli Çakıl Sokağı');
  expect(screen.getByRole('banner')).not.toHaveTextContent('Boş Sokak');
});

it('shows the Gantt of the street picked in the header', () => {
  render(<PlanDataProvider value={twoStreets}><PlanPage /></PlanDataProvider>);
  const select = screen.getByRole('combobox', { name: 'Sokak' });
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Tüm sokaklar', 'Renkli Çakıl Sokağı', 'Mavi Taş Sokağı']);
  fireEvent.change(select, { target: { value: 'ikinci-sokak' } });
  expect(screen.getByRole('row', { name: /İçme suyu hattı/ })).toBeInTheDocument();
  expect(screen.queryByRole('row', { name: /Doğalgaz arıza/ })).toBeNull();
  fireEvent.change(select, { target: { value: '' } });
  expect(screen.getByRole('row', { name: /Doğalgaz arıza/ })).toBeInTheDocument();
});

it('opens the cost breakdown per job when the estimated cost is clicked', () => {
  render(<PlanDataProvider value={demoPlanFixture}><PlanPage /></PlanDataProvider>);
  expect(screen.queryByRole('list', { name: 'Maliyet dökümü' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: /950\.000 TL/ }));

  const items = within(screen.getByRole('list', { name: 'Maliyet dökümü' })).getAllByRole('listitem').map((li) => li.textContent);
  expect(items).toEqual([
    'Doğalgaz arıza onarımı20.000 TL',
    'İçme suyu hattı300.000 TL',
    'Kanalizasyon hattı250.000 TL',
    'Elektrik kablosu120.000 TL',
    'Fiber hat60.000 TL',
    'Nihai asfalt150.000 TL',
    'Kazı ve geçici kapatma (1 × 50.000 TL)50.000 TL',
    'Toplam950.000 TL',
  ]);
});
