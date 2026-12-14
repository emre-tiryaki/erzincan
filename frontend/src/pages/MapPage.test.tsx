import type { ReactNode } from 'react';
import { fireEvent, render as rtlRender, screen, within } from '@testing-library/react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { roads } from '../data/roads.ts';
import { MapPage, MapPanel } from './MapPage.tsx';

vi.mock('@react-three/fiber', () => ({ Canvas: () => <div data-testid="canvas" /> }));
vi.mock('@react-three/drei', () => ({ Bounds: () => null, Edges: () => null, Html: () => null, OrbitControls: () => null, Outlines: () => null }));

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
  const panel = (props: Partial<Parameters<typeof MapPanel>[0]> = {}) =>
    render(<MapPanel roadId={road.id} assignments={[]} onAssign={() => {}} {...props} />);

  it('asks for a street on the map when none is selected', () => {
    panel({ roadId: null });
    expect(screen.getByText(/Haritadan bir sokak seçin/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Sokak')).toBeNull();
    expect(screen.getByRole('button', { name: 'İşi Ata' })).toBeDisabled();
  });

  it('offers each job type as a choice with its own icon', () => {
    panel();
    const choices = screen.getByRole('radiogroup', { name: 'İş türü' });
    const fiber = within(choices).getByRole('radio', { name: /Fiber hat/ });
    expect(fiber.closest('label')).toHaveTextContent('lan');
    expect(within(choices).getByRole('radio', { name: /İçme suyu hattı/ }).closest('label')).toHaveTextContent('water_drop');
  });

  it('assigns the chosen job on the chosen start date', async () => {
    const onAssign = vi.fn();
    panel({ onAssign });
    expect(screen.getByRole('heading', { name: road.name })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Fiber hat/ }));
    fireEvent.change(screen.getByRole('slider', { name: 'Başlangıç tarihi' }), { target: { value: '10' } });
    expect(screen.getByRole('status', { name: 'Seçilen tarih' })).toHaveTextContent('24 Kasım 2026Bitiş 25 Kasım 2026');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Ata' }));
    expect(onAssign).toHaveBeenCalledWith({ roadId: road.id, jobId: 'fiber', startDay: 10 });
  });

  it('lists assigned jobs with their dates and disables them as choices', () => {
    panel({ assignments: [{ roadId: road.id, jobId: 'fiber', startDay: 3 }] });
    expect(screen.getByRole('list', { name: 'Atanan işler' })).toHaveTextContent('Fiber hat17 Kasım – 18 Kasım');
    expect(screen.getByRole('radio', { name: /Fiber hat/ })).toBeDisabled();
  });
});

describe('MapPage', () => {
  it('opens the 3D model of the selected street in a dialog and closes it', async () => {
    render(<MapPage roadId={roads[0].id} onSelect={() => {}} assignments={[]} />);
    await userEvent.click(screen.getByRole('button', { name: '3B model' }));
    expect(await screen.findByRole('dialog', { name: `${roads[0].name} 3B modeli` })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the 3D model button disabled until a street is selected', () => {
    render(<MapPage roadId={null} onSelect={() => {}} assignments={[]} />);
    expect(screen.getByRole('button', { name: '3B model' })).toBeDisabled();
  });
});
