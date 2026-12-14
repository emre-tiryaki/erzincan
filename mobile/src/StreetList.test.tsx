import { fireEvent, render, screen } from '@testing-library/react-native';
import { neighborhood } from './neighborhood.ts';
import { onTime } from './fixtures.ts';
import { formatDistance } from './ui.tsx';
import { StreetList } from './StreetList.tsx';

describe('StreetList', () => {
  it('announces street rows as buttons', async () => {
    const onSelect = jest.fn();
    await render(<StreetList streets={neighborhood(onTime, new Date(2026, 10, 16))} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('button', { name: /Renkli Çakıl Sokağı/ }));
    expect(onSelect).toHaveBeenCalledWith('demo-sokak');
  });

  it('shows the distance of each street when it is known', async () => {
    const [street] = neighborhood(onTime, new Date(2026, 10, 16));
    await render(<StreetList streets={[{ ...street, distance: 348 }]} onSelect={jest.fn()} />);
    expect(screen.getByText('350 m')).toBeTruthy();
  });

  it('scrolls the street cards sideways', async () => {
    await render(<StreetList streets={neighborhood(onTime, new Date(2026, 10, 16))} onSelect={jest.fn()} />);
    expect(screen.getByTestId('street-list').props.horizontal).toBe(true);
  });

  it('shows no distance without a location', async () => {
    await render(<StreetList streets={neighborhood(onTime, new Date(2026, 10, 16))} onSelect={jest.fn()} />);
    expect(screen.queryByText(/ m$/)).toBeNull();
  });
});

describe('formatDistance', () => {
  it('rounds metres to tens and switches to kilometres', () => {
    expect(formatDistance(348)).toBe('350 m');
    expect(formatDistance(1520)).toBe('1,5 km');
  });
});
