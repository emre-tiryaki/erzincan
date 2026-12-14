import type { ReactNode } from 'react';
import { render as rtlRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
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
const road = { ...demoPlanFixture.streets[0], highway: 'residential', lines: [] };
const empty = { highway: 'residential', id: 'bos-sokak', name: 'Boş Sokak', lines: [] };

describe('StreetModel', () => {
  it('opens as a dialog named after the street with the 3D scene and the lines recorded on it', () => {
    render(<StreetModel road={road} onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: `${road.name} 3B modeli` });
    expect(within(dialog).getByTestId('canvas')).toBeInTheDocument();
    const lines = within(dialog).getByRole('list', { name: 'Hatlar' });
    expect(within(lines).getAllByRole('button')).toHaveLength(6);
    expect(lines).toHaveTextContent('Kanalizasyon hattı');
    expect(lines).toHaveTextContent('2 m');
  });

  it('shows the details and the conflict explanation of a picked red line', async () => {
    render(<StreetModel road={road} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Doğalgaz arıza onarımı/ }));
    const detail = screen.getByRole('status', { name: 'Hat detayı' });
    expect(detail).toHaveTextContent('Mavi Kıvılcım Doğalgaz');
    expect(detail).toHaveTextContent('0,8 m');
    expect(detail).toHaveTextContent('14 Kasım 2026');
    expect(screen.getByRole('note')).toHaveTextContent(
      'Doğalgaz arıza onarımı (0,8 m) ile Elektrik kablosu (1 m) arasında 0,2 m var',
    );
  });

  it('labels later dated jobs', () => {
    render(<StreetModel road={road} onClose={() => {}} />);
    expect(screen.getByRole('button', { name: /Fiber hat genişletme/ })).toHaveTextContent('İleri tarihli');
  });

  it('says so when the street has no recorded lines', () => {
    render(<StreetModel road={empty} onClose={() => {}} />);
    expect(screen.getByText('Bu sokakta kayıtlı hat yok.')).toBeInTheDocument();
  });

  it('closes with the close button and with Escape', async () => {
    const onClose = vi.fn();
    render(<StreetModel road={road} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
