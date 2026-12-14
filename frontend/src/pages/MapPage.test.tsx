import type { ReactNode } from 'react';
import { render as rtlRender, screen } from '@testing-library/react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import roadsFixture from '../../../tests/roads-fixture.json';
import type { Road } from '../api.ts';
import { MapPanel } from './MapPage.tsx';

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
    expect(screen.getByRole('button', { name: 'İşi Ata' })).toBeDisabled();
  });

  it('selects a street from the form', async () => {
    const onRoadChange = vi.fn();
    render(<MapPanel {...props} roadId={null} onRoadChange={onRoadChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Sokak'), road.name);
    expect(onRoadChange).toHaveBeenCalledWith(road.id);
  });

  it('assigns the chosen job to the selected street', async () => {
    const onAssign = vi.fn();
    render(<MapPanel {...props} roadId={road.id} onAssign={onAssign} />);
    expect(screen.getByRole('heading', { name: road.name })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('İş'), 'Fiber hat');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Ata' }));
    expect(onAssign).toHaveBeenCalledWith(road.id, 'fiber');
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
    expect(screen.queryByRole('option', { name: 'Fiber hat' })).toBeNull();
  });
});
