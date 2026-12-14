import { render, screen } from '@testing-library/react-native';
import { streetWorks } from './neighborhood.ts';
import { onTime } from './fixtures.ts';
import { StreetDetail } from './StreetDetail.tsx';

const today = new Date(2026, 10, 21);

describe('StreetDetail', () => {
  it('dates the asphalt by the final asphalt and lists the later dated job apart', async () => {
    await render(<StreetDetail street={streetWorks('demo-sokak', onTime, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.getByText('30 Kasım')).toBeTruthy();
    expect(screen.getByText(/Ayrıca: Fiber hat genişletme, 13 Nisan/)).toBeTruthy();
    expect(screen.queryByText(/gecikti/)).toBeNull();
  });

  it('shows a street with only a later dated job without a Gantt', async () => {
    const data = { ...onTime, jobs: [], plan: { ...onTime.plan, jobs: [] } };
    await render(<StreetDetail street={streetWorks('demo-sokak', data, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.getByText(/Ayrıca: Fiber hat genişletme, 13 Nisan/)).toBeTruthy();
    expect(screen.queryByLabelText('Çalışma takvimi')).toBeNull();
  });
});
