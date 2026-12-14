import { render as rtlRender, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { shortDayDate } from '../demo-date.ts';
import { DAY_PX, Gantt } from './Gantt.tsx';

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

  it('scrolls the full chart sideways but not the compact one', () => {
    const { unmount } = render(<Gantt plan={plan} span={plan.finishDay} />);
    expect(screen.getByRole('region', { name: 'Zaman çizelgesi kaydırma alanı' })).toHaveClass('overflow-x-auto');
    unmount();
    render(<Gantt plan={plan} span={plan.finishDay} compact />);
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('sizes bars and ghost bars in pixels per day on a long span', () => {
    const s = plan.jobs[0];
    const ghost = { ...plan, jobs: plan.jobs.map((j) => ({ ...j, endDay: j.startDay + 1 })) };
    render(<Gantt plan={plan} span={150} ghost={ghost} />);
    const cell = screen.getByRole('row', { name: new RegExp(`gün ${s.startDay}–${s.endDay}$`) }).querySelector('[role=cell]')!;
    const [g, bar] = cell.children as unknown as HTMLElement[];
    expect(g.style.width).toBe(`${DAY_PX}px`);
    expect(bar.style.left).toBe(`${s.startDay * DAY_PX}px`);
    expect(bar.style.width).toBe(`${(s.endDay - s.startDay) * DAY_PX}px`);
  });

  it('labels weekly ticks with the calendar date', () => {
    render(<Gantt plan={plan} span={150} />);
    expect(screen.getByText(shortDayDate(demoPlanFixture.startDate, 7))).toBeInTheDocument();
    expect(screen.queryByText(shortDayDate(demoPlanFixture.startDate, 8))).toBeNull();
  });
});
