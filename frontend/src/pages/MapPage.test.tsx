import type { ReactNode } from 'react';
import { render as rtlRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import type { PlanData } from '../api.ts';
import { jobsOnStreet, MapPage, MapPanel } from './MapPage.tsx';

// jsdom has no WebGL: the 3D canvas is a stub.
vi.mock('@react-three/fiber', () => ({ Canvas: () => <div data-testid="canvas" /> }));
vi.mock('@react-three/drei', () => ({
  Bounds: () => null,
  Edges: () => null,
  Html: () => null,
  OrbitControls: () => null,
  Outlines: () => null,
}));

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

  it('says when the street has no recorded jobs', () => {
    render(<MapPanel roadId={quiet.id} />);
    expect(screen.getByText('Bu sokakta kayıtlı iş yok.')).toBeInTheDocument();
  });

  it('offers each job type with its own icon and keeps the form closed until a street is picked', () => {
    render(<MapPanel roadId={null} />);
    const choices = screen.getByRole('radiogroup', { name: 'İş türü' });
    expect(within(choices).getByRole('radio', { name: /Fiber hat/ }).closest('label')).toHaveTextContent('lan');
    expect(within(choices).getByRole('radio', { name: /İçme suyu hattı/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'İşi Kaydet' })).toBeDisabled();
  });
  it('picks the agency from a dropdown of the recorded agencies or takes a new name', async () => {
    render(<MapPanel roadId="demo-sokak" />);
    const select = screen.getByRole('combobox', { name: 'Kurum' });
    const names = within(select).getAllByRole('option').map((o) => o.textContent);
    expect(names).toEqual(['Kurum seçin', ...demoPlanFixture.agencies.map((a) => a.name), 'Yeni kurum…']);
    expect(screen.queryByRole('textbox', { name: 'Yeni kurum adı' })).toBeNull();
    await userEvent.selectOptions(select, 'Yeni kurum…');
    expect(screen.getByRole('textbox', { name: 'Yeni kurum adı' })).toBeInTheDocument();
  });

  it('chooses the start date on a dial that only turns forward', () => {
    render(<MapPanel roadId="demo-sokak" />);
    const dial = screen.getByRole('slider', { name: 'Başlangıç tarihi' });
    expect(dial).toHaveAttribute('aria-valuemin', '0');
    expect(screen.getByRole('status', { name: 'Seçilen tarih' })).toHaveTextContent('Planlayıcı yerleştirir');
  });
});

describe('MapPage', () => {
  it('selects a street by name even when it has no jobs', async () => {
    const onSelect = vi.fn();
    render(<MapPage roadId={null} onSelect={onSelect} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Sokak veya cadde ara' }), 'sessiz');
    const results = screen.getByRole('list', { name: 'Sokak arama sonuçları' });
    await userEvent.click(within(results).getByRole('button', { name: quiet.name }));
    expect(onSelect).toHaveBeenCalledWith(quiet.id);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('opens the 3D model of the selected street in a dialog and closes it', async () => {
    render(<MapPage roadId="demo-sokak" onSelect={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: '3B model' }));
    expect(await screen.findByRole('dialog', { name: 'Renkli Çakıl Sokağı 3B modeli' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the 3D model button disabled until a street is selected', () => {
    render(<MapPage roadId={null} onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: '3B model' })).toBeDisabled();
  });

  it('shows the depth conflict check of the recorded lines', () => {
    render(<MapPage roadId={null} onSelect={() => {}} />);
    expect(screen.getByRole('list', { name: 'Çakışma kontrolü' })).toBeInTheDocument();
  });
});
