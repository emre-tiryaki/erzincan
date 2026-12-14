import { render as rtlRender, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { buildInitialPlan } from '../../../planner/src/planner.ts';
import { demoJobs } from '../../../shared/demo-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { Gantt } from './Gantt.tsx';

const plan = buildInitialPlan(demoJobs);
const render = (ui: ReactNode) => rtlRender(<PlanDataProvider value={{ jobs: demoJobs, plan }}>{ui}</PlanDataProvider>);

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
