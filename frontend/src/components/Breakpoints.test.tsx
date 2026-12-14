import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Breakpoints } from './Breakpoints.tsx';

describe('Breakpoints', () => {
  it('lists the 0–60 day bands for the water job from the API', async () => {
    render(<Breakpoints jobId="icme-suyu" />);
    const list = await screen.findByRole('list', { name: 'Kırılma noktaları' });

    expect(within(list).getByText('0–4 gün')).toBeInTheDocument();
    expect(within(list).getByText('Plan esner')).toBeInTheDocument();
    expect(within(list).getByText('5–9 gün')).toBeInTheDocument();
    expect(within(list).getByText('+1 kazı')).toBeInTheDocument();
    expect(within(list).getByText('10–60 gün')).toBeInTheDocument();
    expect(within(list).getByText('Kış yasağına girer, iş bahara kalır')).toBeInTheDocument();
  });

  it('shows the outcome of the delay chosen on the slider and marks its band', async () => {
    render(<Breakpoints jobId="icme-suyu" />);
    const slider = await screen.findByRole('slider', { name: 'Gecikme senaryosu' });
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '60');

    fireEvent.change(slider, { target: { value: '3' } });
    expect(screen.getByText('3 gün gecikirse: Plan esner')).toBeInTheDocument();
    expect(screen.getByText('0–4 gün').closest('li')).toHaveAttribute('aria-current', 'true');

    fireEvent.change(slider, { target: { value: '30' } });
    expect(screen.getByText('30 gün gecikirse: Kış yasağına girer, iş bahara kalır')).toBeInTheDocument();
    expect(screen.getByText('10–60 gün').closest('li')).toHaveAttribute('aria-current', 'true');
  });
});
