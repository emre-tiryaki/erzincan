import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Sidebar } from './Sidebar.tsx';

afterEach(() => localStorage.clear());

describe('Sidebar', () => {
  it('collapses and expands, keeping links reachable by name', async () => {
    render(<Sidebar route="plan" />);
    const toggle = screen.getByRole('button', { name: 'Kenar çubuğunu daralt' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(toggle);
    const expand = screen.getByRole('button', { name: 'Kenar çubuğunu genişlet' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Kazı Orkestratörü')).toHaveAttribute('aria-hidden', 'true');

    await userEvent.click(expand);
    expect(screen.getByRole('button', { name: 'Kenar çubuğunu daralt' })).toBeInTheDocument();
  });

  it('remembers the collapsed state', async () => {
    const { unmount } = render(<Sidebar route="plan" />);
    await userEvent.click(screen.getByRole('button', { name: 'Kenar çubuğunu daralt' }));
    unmount();
    render(<Sidebar route="plan" />);
    expect(screen.getByRole('button', { name: 'Kenar çubuğunu genişlet' })).toBeInTheDocument();
  });
});

describe('Sidebar collapsed hints', () => {
  it('shows the item name beside the icon on hover only when collapsed', async () => {
    render(<Sidebar route="plan" />);
    await userEvent.hover(screen.getByRole('link', { name: 'Harita' }));
    expect(screen.queryByRole('tooltip')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Kenar çubuğunu daralt' }));
    await userEvent.hover(screen.getByRole('link', { name: 'Harita' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Harita');

    await userEvent.unhover(screen.getByRole('link', { name: 'Harita' }));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
