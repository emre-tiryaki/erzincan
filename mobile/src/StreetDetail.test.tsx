import { render, screen } from '@testing-library/react-native';
import { streetWorks } from './neighborhood.ts';
import { onTime } from './fixtures.ts';
import { StreetDetail } from './StreetDetail.tsx';

const today = new Date(2026, 10, 16);

describe('StreetDetail', () => {
  it('dates the asphalt by the final asphalt and lists the later dated job apart', async () => {
    await render(<StreetDetail street={streetWorks('demo-sokak', onTime, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.getByText('25 Kasım')).toBeTruthy();
    expect(screen.getByText(/Ayrıca: Fiber hat genişletme, 8 Nisan/)).toBeTruthy();
    expect(screen.queryByText(/gecikti/)).toBeNull();
  });

  it('warns when a few more days of delay push the street into the winter ban', async () => {
    await render(<StreetDetail street={streetWorks('demo-sokak', onTime, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.getByText('6 gün daha gecikirse kazı yasağına girer, bitiş bahara kalır.')).toBeTruthy();
  });

  it('shows no winter ban warning without a ban', async () => {
    const data = { ...onTime, winterBan: undefined };
    await render(<StreetDetail street={streetWorks('demo-sokak', data, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.queryByText(/kazı yasağına/)).toBeNull();
  });

  it('shows a street with only a later dated job without a Gantt', async () => {
    const data = { ...onTime, jobs: [], plan: { ...onTime.plan, jobs: [] } };
    await render(<StreetDetail street={streetWorks('demo-sokak', data, today)} agencies={onTime.agencies} onBack={() => {}} />);
    expect(screen.getByText(/Ayrıca: Fiber hat genişletme, 8 Nisan/)).toBeTruthy();
    expect(screen.queryByLabelText('Çalışma takvimi')).toBeNull();
  });
});
