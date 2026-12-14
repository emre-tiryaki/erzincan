import { fireEvent, render, screen } from '@testing-library/react-native';
import { neighborhood } from './neighborhood.ts';
import { onTime } from './fixtures.ts';
import { StreetList } from './StreetList.tsx';

describe('StreetList', () => {
  it('announces street rows as buttons', async () => {
    const onSelect = jest.fn();
    await render(<StreetList streets={neighborhood(onTime, new Date(2026, 10, 16))} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('button', { name: /Renkli Çakıl Sokağı/ }));
    expect(onSelect).toHaveBeenCalledWith('demo-sokak');
  });
});
