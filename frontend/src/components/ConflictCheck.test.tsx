import type { ReactNode } from 'react';
import { render as rtlRender, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import type { PlanData } from '../api.ts';
import { ConflictCheck } from './ConflictCheck.tsx';

const render = (ui: ReactNode, data: PlanData = demoPlanFixture) =>
  rtlRender(<PlanDataProvider value={data}>{ui}</PlanDataProvider>);

describe('ConflictCheck', () => {
  it('marks recorded lines too close in depth on the same street red and the rest green', () => {
    render(<ConflictCheck />);
    const list = screen.getByRole('list', { name: 'Çakışma kontrolü' });
    expect(within(list).getAllByRole('button', { name: /Çakışma riski/ })).toHaveLength(2);
    expect(within(list).getAllByText('Uygun')).toHaveLength(4);
  });

  it('explains which two lines conflict and by how much when a red line is clicked', async () => {
    render(<ConflictCheck />);
    await userEvent.click(screen.getAllByRole('button', { name: /Çakışma riski/ })[0]);
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent('Doğalgaz arıza onarımı (0,8 m) ile Elektrik kablosu (1 m) arasında 0,2 m var');
    expect(note).toHaveTextContent('Güvenli fark 0,3 m');
    expect(note).toHaveTextContent('öneri');
  });

  it('says nothing is recorded yet when the database has no jobs', () => {
    render(<ConflictCheck />, { ...demoPlanFixture, jobs: [], futureJobs: [], plan: { ...demoPlanFixture.plan, jobs: [] } });
    expect(screen.getByText(/Henüz kayıtlı iş yok/)).toBeInTheDocument();
  });
});
