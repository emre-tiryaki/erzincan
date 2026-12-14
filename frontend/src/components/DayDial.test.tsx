import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DayDial, TICK_PX } from './DayDial.tsx';

function Harness({ max = 90, disabled = false }: { max?: number; disabled?: boolean }) {
  const [day, setDay] = useState(0);
  return <DayDial value={day} max={max} onChange={setDay} startDate="2026-11-14" disabled={disabled} label="Başlangıç tarihi" />;
}

const dial = () => screen.getByRole('slider', { name: 'Başlangıç tarihi' });

describe('DayDial', () => {
  it('moves forward a day per wheel step and never goes before the first day', () => {
    render(<Harness />);
    fireEvent.wheel(dial(), { deltaY: 100 });
    fireEvent.wheel(dial(), { deltaY: 100 });
    expect(dial()).toHaveAttribute('aria-valuenow', '2');
    fireEvent.wheel(dial(), { deltaY: -500 });
    expect(dial()).toHaveAttribute('aria-valuenow', '0');
  });

  it('moves forward when the dial is held and dragged to the left', () => {
    render(<Harness />);
    fireEvent.pointerDown(dial(), { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(dial(), { clientX: 300 - TICK_PX * 5, pointerId: 1 });
    fireEvent.pointerUp(dial(), { pointerId: 1 });
    expect(dial()).toHaveAttribute('aria-valuenow', '5');
    fireEvent.pointerMove(dial(), { clientX: 0, pointerId: 1 });
    expect(dial()).toHaveAttribute('aria-valuenow', '5');
  });

  it('stops at the last day', () => {
    render(<Harness max={3} />);
    fireEvent.wheel(dial(), { deltaY: 1000 });
    expect(dial()).toHaveAttribute('aria-valuenow', '3');
  });

  it('steps with the arrow keys and reads out the chosen date', async () => {
    render(<Harness />);
    dial().focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');
    expect(dial()).toHaveAttribute('aria-valuenow', '1');
    expect(dial()).toHaveAttribute('aria-valuetext', '15 Kasım 2026');
  });

  it('ignores input when disabled', () => {
    render(<Harness disabled />);
    fireEvent.wheel(dial(), { deltaY: 100 });
    expect(dial()).toHaveAttribute('aria-valuenow', '0');
  });
});
