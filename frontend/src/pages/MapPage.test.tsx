import type { ReactNode } from 'react';
import { render as rtlRender, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import type { PlanData } from '../api.ts';
import { jobsOnStreet, MapPanel } from './MapPage.tsx';

const quiet = { id: 'sessiz-sokak', name: 'Sessiz Sokak', lines: [] };
const data: PlanData = { ...demoPlanFixture, streets: [...demoPlanFixture.streets, quiet] };
const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={data}>{ui}</PlanDataProvider>);

describe('jobsOnStreet', () => {
  it('returns the street jobs from the plan and the later dated ones, by start day', () => {
    const list = jobsOnStreet(data, 'demo-sokak');
    expect(list.map((w) => w.job.id)).toEqual([
      ...demoPlanFixture.plan.jobs.map((s) => s.jobId),
      ...demoPlanFixture.futureJobs.map((j) => j.id),
    ]);
    expect(list.at(-1)).toMatchObject({ startDay: 150, endDay: 152 });
  });

  it('returns nothing for a street without jobs', () => {
    expect(jobsOnStreet(data, quiet.id)).toEqual([]);
  });
});

describe('MapPanel', () => {
  it('asks for a street on the map when none is selected', () => {
    render(<MapPanel roadId={null} />);
    expect(screen.getByText(/Haritadan bir sokak seçin/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Kayıtlı işler' })).toBeNull();
  });

  it('lists the jobs recorded on the street with their dates', () => {
    render(<MapPanel roadId="demo-sokak" />);
    expect(screen.getByRole('heading', { name: 'Renkli Çakıl Sokağı' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Kayıtlı işler' });
    expect(list).toHaveTextContent('Doğalgaz arıza onarımı14 Kasım – 14 Kasım');
    expect(list).toHaveTextContent('Fiber hat genişletme');
  });

  it('says when the street has no recorded jobs and offers no way to add one', () => {
    render(<MapPanel roadId={quiet.id} />);
    expect(screen.getByText('Bu sokakta kayıtlı iş yok.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'İşi Ata' })).toBeNull();
  });
});
