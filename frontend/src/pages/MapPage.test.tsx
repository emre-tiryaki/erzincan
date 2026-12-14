import type { ReactNode } from 'react';
import { fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import roadsFixture from '../../../tests/roads-fixture.json';
import type { Road } from '../api.ts';
import { MapPage, MapPanel } from './MapPage.tsx';

vi.mock('react-leaflet', () => ({
  MapContainer: () => <div aria-label="Erzincan sokak haritası" />,
  Marker: () => null, TileLayer: () => null, Polyline: () => null, Tooltip: () => null,
}));
vi.mock('../components/StreetModel.tsx', () => ({ StreetModel: () => <div role="dialog" /> }));

const render = (ui: ReactNode) =>
  rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);
const roads = roadsFixture.map((road) => ({ ...road, highway: 'residential', lines: road.lines as Road['lines'] }));
const props = { roads, jobs: demoPlanFixture.jobs, onRoadChange: () => {}, onAssign: async () => {}, onViewPlan: () => {} };

describe('roads data', () => {
  it('has named real streets with line geometry', () => {
    expect(roads.length).toBeGreaterThan(5);
    for (const r of roads) {
      expect(r.name).not.toBe('');
      expect(r.lines.every((l) => l.length >= 2)).toBe(true);
    }
  });
});

describe('MapPanel', () => {
  const road = roads[0];
  it('asks for a street when none is selected', () => {
    render(<MapPanel {...props} roadId={null} />);
    expect(screen.getByText(/Haritadan bir sokak seçin/)).toBeInTheDocument();
    expect(screen.getByLabelText('Sokak')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'İşi Ata' })).toBeDisabled();
  });

  it('selects a street from the form', async () => {
    const onRoadChange = vi.fn();
    render(<MapPanel {...props} roadId={null} onRoadChange={onRoadChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Sokak'), road.name);
    expect(onRoadChange).toHaveBeenCalledWith(road.id);
  });

  it('assigns the chosen job on the chosen start date', async () => {
    const onAssign = vi.fn();
    render(<MapPanel {...props} roadId={road.id} onAssign={onAssign} />);
    expect(screen.getByRole('heading', { name: road.name })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Fiber hat/ }));
    fireEvent.change(screen.getByRole('slider', { name: 'Başlangıç tarihi' }), { target: { value: '10' } });
    expect(screen.getByRole('status', { name: 'Seçilen tarih' })).toHaveTextContent('24 Kasım 2026Bitiş 25 Kasım 2026');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Ata' }));
    expect(onAssign).toHaveBeenCalledWith(road.id, 'fiber', 10);
  });

  it('lists jobs already assigned to the street and hides them from the choices', () => {
    render(
      <MapPanel
        {...props}
        roadId={road.id}
        jobs={props.jobs.map((job) => job.id === 'fiber' ? { ...job, streetId: road.id } : job)}
      />,
    );
    expect(screen.getByRole('list', { name: 'Atanan işler' })).toHaveTextContent('Fiber hat');
    expect(screen.getByRole('radio', { name: /Fiber hat/ })).toBeDisabled();
  });
});

it('switches between the API-backed map and the 3D view', async () => {
  render(<MapPage roads={roads} plans={[]} jobs={[]} roadId={roads[0].id} onSelect={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: '3B görünüm' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});
