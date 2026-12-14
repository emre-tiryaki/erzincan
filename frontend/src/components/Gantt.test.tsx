import { render as rtlRender, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { Gantt } from './Gantt.tsx';

const { plan } = demoPlanFixture;
const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={demoPlanFixture}>{ui}</PlanDataProvider>);

it('shows the agency name from the current API data', () => {
  const data = { ...demoPlanFixture, agencies: [{ id: 'su-kanalizasyon', name: 'Yeni Su Kurumu' }] };
  rtlRender(<PlanDataProvider value={data}><Gantt plan={plan} span={plan.finishDay} /></PlanDataProvider>);
  expect(screen.getByRole('row', { name: /İçme suyu hattı/ })).toHaveTextContent('Yeni Su Kurumu');
});

describe('Gantt', () => {
  it('shows one row per job with its day range', () => {
    render(<Gantt plan={plan} span={plan.finishDay} />);
    for (const s of plan.jobs)
      expect(screen.getByRole('row', { name: new RegExp(`gün ${s.startDay}–${s.endDay}$`) })).toBeInTheDocument();
  });

  it('marks the emergency repair and the final asphalt', () => {
    render(<Gantt plan={plan} span={plan.finishDay} />);
    expect(screen.getByRole('row', { name: /Doğalgaz arıza/ })).toHaveTextContent('Acil');
    expect(screen.getByRole('row', { name: /Nihai asfalt/ })).toHaveTextContent('Son iş');
  });

  it('draws the marker label', () => {
    render(<Gantt plan={plan} span={plan.finishDay} marker={{ day: 17, label: 'İlk plan bitişi' }} />);
    expect(screen.getByText('İlk plan bitişi')).toBeInTheDocument();
  });
});
