import { render, screen } from '@testing-library/react-native';
import { MapLegend } from './StreetMap.tsx';

describe('MapLegend', () => {
  it('explains the four map colours', async () => {
    await render(<MapLegend />);
    for (const label of ['Kazı sürüyor', 'Planlandı', 'Tamamlandı', 'Çalışma yok']) expect(screen.getByText(label)).toBeTruthy();
  });
});
