import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getPlan } from '../api.ts';
import { Gantt } from './Gantt.tsx';

describe('Gantt', () => {
  it('shows one row per job with its day range', () => {
    const plan = getPlan();
    render(<Gantt plan={plan} span={plan.finishDay} />);
    for (const s of plan.jobs)
      expect(screen.getByRole('row', { name: new RegExp(`gün ${s.startDay}–${s.endDay}$`) })).toBeInTheDocument();
  });

  it('marks the emergency repair and the final asphalt', () => {
    const plan = getPlan();
    render(<Gantt plan={plan} span={plan.finishDay} />);
    expect(screen.getByRole('row', { name: /Doğalgaz arıza/ })).toHaveTextContent('Acil');
    expect(screen.getByRole('row', { name: /Nihai asfalt/ })).toHaveTextContent('Son iş');
  });

  it('draws the marker label', () => {
    const plan = getPlan();
    render(<Gantt plan={plan} span={plan.finishDay} marker={{ day: 17, label: 'İlk plan bitişi' }} />);
    expect(screen.getByText('İlk plan bitişi')).toBeInTheDocument();
  });
});
