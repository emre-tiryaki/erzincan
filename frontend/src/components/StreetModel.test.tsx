import type { ReactNode } from 'react';
import { render as rtlRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { roads } from '../data/roads.ts';
import { StreetModel } from './StreetModel.tsx';

// jsdom has no WebGL: the 3D canvas is a stub, the DOM around it is tested.
vi.mock('@react-three/fiber', () => ({ Canvas: () => <div data-testid="canvas" /> }));
vi.mock('@react-three/drei', () => ({
  Bounds: () => null,
  Edges: () => null,
  Html: () => null,
  OrbitControls: () => null,
  Outlines: () => null,
}));

const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);
const road = roads[0];

describe('StreetModel', () => {
  it('opens as a dialog named after the street with the 3D scene and its lines', () => {
    render(<StreetModel road={road} assignments={[]} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: `${road.name} 3B modeli` });
    expect(within(dialog).getByTestId('canvas')).toBeInTheDocument();
    const lines = within(dialog).getByRole('list', { name: 'Hatlar' });
    expect(within(lines).getAllByRole('button')).toHaveLength(5);
    expect(lines).toHaveTextContent('Kanalizasyon hattı');
    expect(lines).toHaveTextContent('2 m');
  });

  it('shows the details and the conflict explanation of a picked red line', async () => {
    render(<StreetModel road={road} assignments={[]} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Doğalgaz arıza onarımı/ }));
    const detail = screen.getByRole('status', { name: 'Hat detayı' });
    expect(detail).toHaveTextContent('Mavi Kıvılcım Doğalgaz');
    expect(detail).toHaveTextContent('0,8 m');
    expect(detail).toHaveTextContent('14 Kasım 2026');
    expect(screen.getByRole('note')).toHaveTextContent(
      'Doğalgaz arıza onarımı (0,8 m) ile Elektrik kablosu (1 m) arasında 0,2 m var',
    );
  });

  it('labels the jobs assigned to this street as planned digs', () => {
    render(
      <StreetModel
        road={road}
        assignments={[
          { roadId: road.id, jobId: 'fiber', startDay: 0 },
          { roadId: roads[1].id, jobId: 'elektrik', startDay: 0 },
        ]}
        onClose={() => {}}
      />,
    );
    expect(screen.getAllByText('Planlı kazı')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Fiber hat/ })).toHaveTextContent('Planlı kazı');
  });

  it('closes with the close button and with Escape', async () => {
    const onClose = vi.fn();
    render(<StreetModel road={road} assignments={[]} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
