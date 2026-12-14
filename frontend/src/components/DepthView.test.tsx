import type { ReactNode } from 'react';
import { act, render as rtlRender, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { roads } from '../data/roads.ts';
import { DEPTH_SCALE, depthPaths, DepthView, streetPaths } from './DepthView.tsx';

// jsdom has no WebGL: the stub keeps DeckGL's props so tests can read layers and call onHover.
const deck = vi.hoisted(() => ({ props: {} as Record<string, any> }));
vi.mock('@deck.gl/react', () => ({
  default: (props: Record<string, unknown>) => {
    deck.props = props;
    return <div data-testid="deck" />;
  },
}));

const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);
const job = (id: string) => demoPlanFixture.jobs.find((j) => j.id === id)!;
const road = roads[0];
const items = [
  { road, job: job('dogalgaz-ariza'), conflict: true },
  { road, job: job('fiber'), conflict: false },
];

describe('depthPaths', () => {
  it('puts each line under its street at its depth, red when it conflicts and green otherwise', () => {
    const paths = depthPaths(items);
    expect(paths).toHaveLength(items.length * road.lines.length);
    const gas = paths.find((p) => p.job.id === 'dogalgaz-ariza')!;
    const [lat, lng] = road.lines[0][0];
    expect(gas.path[0]).toEqual([lng, lat, -0.8 * DEPTH_SCALE]);
    expect(gas.color).toEqual([255, 59, 48]);
    expect(paths.find((p) => p.job.id === 'fiber')!.color).toEqual([52, 199, 89]);
  });
});

describe('DepthView', () => {
  it('draws the lines in a tilted 3D view', () => {
    render(<DepthView items={items} roadId={null} onSelect={() => {}} />);
    expect(screen.getByTestId('deck')).toBeInTheDocument();
    expect(deck.props.initialViewState.pitch).toBeGreaterThan(30);
    const lines = deck.props.layers.find((l: { id: string }) => l.id === 'depth-lines');
    expect(lines.props.data).toEqual(depthPaths(items));
  });

  it('shows agency, depth and start date of the hovered line', () => {
    render(<DepthView items={items} roadId={null} onSelect={() => {}} />);
    const gas = depthPaths(items).find((p) => p.job.id === 'dogalgaz-ariza');
    act(() => deck.props.onHover({ object: gas }));
    const detail = screen.getByRole('status', { name: 'Hat detayı' });
    expect(detail).toHaveTextContent('Doğalgaz arıza onarımı');
    expect(detail).toHaveTextContent('Mavi Kıvılcım Doğalgaz');
    expect(detail).toHaveTextContent('0,8 m');
    expect(detail).toHaveTextContent('14 Kasım 2026');
    act(() => deck.props.onHover({ object: null }));
    expect(screen.queryByRole('status', { name: 'Hat detayı' })).toBeNull();
  });

  it('draws every street on the surface so it can be picked in 3D, the selected one in blue', async () => {
    const onSelect = vi.fn();
    render(<DepthView items={[]} roadId={road.id} onSelect={onSelect} />);
    const streets = deck.props.layers.find((l: { id: string }) => l.id === 'streets');
    expect(streets.props.data).toEqual(streetPaths(road.id));
    const picked = streetPaths(road.id).find((p) => p.road.id === roads[1].id)!;
    expect(picked.path[0][2]).toBe(0);
    expect(streetPaths(road.id).find((p) => p.road.id === road.id)!.color).toEqual([0, 122, 255]);
    expect(picked.color).toEqual([142, 142, 147]);
    act(() => deck.props.onClick({ object: picked }));
    expect(onSelect).toHaveBeenCalledWith(roads[1].id);
    act(() => deck.props.onHover({ object: picked }));
    expect(screen.queryByRole('status', { name: 'Hat detayı' })).toBeNull();
  });

  it('tells what to do when no line is assigned yet, and how to move the view', () => {
    render(<DepthView items={[]} roadId={null} onSelect={() => {}} />);
    expect(screen.getByText(/Bir sokağa tıklayın/)).toBeInTheDocument();
    expect(screen.getByText(/Ctrl \+ sürükle: döndür/)).toBeInTheDocument();
  });

  it('hides the empty hint once lines are drawn', () => {
    render(<DepthView items={items} roadId={null} onSelect={() => {}} />);
    expect(screen.queryByText(/Bir sokağa tıklayın/)).toBeNull();
  });
});
