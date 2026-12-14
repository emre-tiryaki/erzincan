import type { ReactNode } from 'react';
import { render as rtlRender, screen } from '@testing-library/react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { roads } from '../data/roads.ts';
import { MapPage, MapPanel } from './MapPage.tsx';

vi.mock('@deck.gl/react', () => ({ default: () => <div data-testid="deck" /> }));

const render = (ui: ReactNode) =>
  rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);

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
    render(<MapPanel roadId={null} onRoadChange={() => {}} assignments={[]} onAssign={() => {}} />);
    expect(screen.getByText(/Haritadan bir sokak seçin/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'İşi Ata' })).toBeDisabled();
  });

  it('selects a street from the form', async () => {
    const onRoadChange = vi.fn();
    render(<MapPanel roadId={null} onRoadChange={onRoadChange} assignments={[]} onAssign={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText('Sokak'), road.name);
    expect(onRoadChange).toHaveBeenCalledWith(road.id);
  });

  it('assigns the chosen job to the selected street', async () => {
    const onAssign = vi.fn();
    render(<MapPanel roadId={road.id} onRoadChange={() => {}} assignments={[]} onAssign={onAssign} />);
    expect(screen.getByRole('heading', { name: road.name })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('İş'), 'Fiber hat');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Ata' }));
    expect(onAssign).toHaveBeenCalledWith({ roadId: road.id, jobId: 'fiber' });
  });

  it('lists jobs already assigned to the street and hides them from the choices', () => {
    render(
      <MapPanel
        roadId={road.id}
        onRoadChange={() => {}}
        assignments={[{ roadId: road.id, jobId: 'fiber' }]}
        onAssign={() => {}}
      />,
    );
    expect(screen.getByRole('list', { name: 'Atanan işler' })).toHaveTextContent('Fiber hat');
    expect(screen.queryByRole('option', { name: 'Fiber hat' })).toBeNull();
  });
});

describe('MapPage', () => {
  it('switches between the 2D street map and the 3D depth view', async () => {
    render(<MapPage roadId={null} onSelect={() => {}} assignments={[{ roadId: roads[0].id, jobId: 'fiber' }]} />);
    const toggle = screen.getByRole('button', { name: '3B görünüm' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('deck')).toBeNull();
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('deck')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Çakışma kontrolü' })).toBeInTheDocument();
    await userEvent.click(toggle);
    expect(screen.queryByTestId('deck')).toBeNull();
  });
});
