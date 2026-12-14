import type { ReactNode } from 'react';
import { render as rtlRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import roadsFixture from '../../../tests/roads-fixture.json';
import type { Road } from '../api.ts';

const roads = roadsFixture.map((road) => ({ ...road, highway: 'residential', lines: road.lines as Road['lines'] }));
import { ConflictCheck } from './ConflictCheck.tsx';

const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);
const [a, b] = roads;

describe('ConflictCheck', () => {
  it('marks lines too close in depth on the same street red and the rest green', () => {
    render(
      <ConflictCheck
        assignments={[
          { roadId: a.id, jobId: 'dogalgaz-ariza', startDay: 0 },
          { roadId: a.id, jobId: 'elektrik', startDay: 0 },
          { roadId: a.id, jobId: 'fiber', startDay: 0 },
          { roadId: b.id, jobId: 'dogalgaz-ariza', startDay: 0 },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Çakışma kontrolü' });
    expect(within(list).getAllByRole('button', { name: /Çakışma riski/ })).toHaveLength(2);
    expect(within(list).getAllByText('Uygun')).toHaveLength(2);
  });

  it('explains which two lines conflict and by how much when a red line is clicked', async () => {
    render(
      <ConflictCheck
        assignments={[
          { roadId: a.id, jobId: 'dogalgaz-ariza', startDay: 0 },
          { roadId: a.id, jobId: 'elektrik', startDay: 0 },
        ]}
      />,
    );
    await userEvent.click(screen.getAllByRole('button', { name: /Çakışma riski/ })[0]);
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent('Doğalgaz arıza onarımı (0,8 m) ile Elektrik kablosu (1 m) arasında 0,2 m var');
    expect(note).toHaveTextContent('Güvenli fark 0,3 m');
    expect(note).toHaveTextContent('öneri');
  });

  it('says nothing is assigned yet when the map is empty', () => {
    render(<ConflictCheck assignments={[]} />);
    expect(screen.getByText(/Henüz atanmış iş yok/)).toBeInTheDocument();
  });
});
