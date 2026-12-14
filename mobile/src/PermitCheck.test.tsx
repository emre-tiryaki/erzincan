import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { onTime } from './fixtures.ts';
import { PermitCheck, PermitResult } from './PermitCheck.tsx';
import { checkPermit, PERMIT_BUFFER_M } from './permits.ts';

const today = new Date(2026, 10, 16);
const onStreet = { coords: { latitude: 39.746, longitude: 39.501, accuracy: 8 } }; // on the test street, which has works

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { High: 4 },
}));
const location = jest.requireMock('expo-location');

describe('PermitResult', () => {
  it('shows agency, job and finish date for a registered excavation', async () => {
    const permit = checkPermit([39.746, 39.501], onTime, today)!;
    await render(<PermitResult permit={permit} agencies={onTime.agencies} />);
    const agency = onTime.agencies.find((a) => a.id === permit.work.job.agencyId)!.name;
    expect(screen.getByText(/^Kayıtlı/)).toBeTruthy();
    expect(screen.getByText(new RegExp(agency))).toBeTruthy();
    expect(screen.getByText(new RegExp(permit.work.job.type))).toBeTruthy();
    expect(screen.getByText(/bitiş/)).toBeTruthy();
  });

  it('warns and links to 153 where nothing is registered', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<PermitResult permit={null} agencies={onTime.agencies} />);
    expect(screen.getByText(/Ruhsatsız olabilir\. 153'e bildir/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: "153'ü ara" }));
    expect(open).toHaveBeenCalledWith('tel:153');
  });
});

describe('PermitCheck', () => {
  it('checks the phone location against the streets in the database', async () => {
    location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    location.getCurrentPositionAsync.mockResolvedValue(onStreet);
    await render(<PermitCheck data={onTime} today={today} />);
    expect(screen.queryByRole('switch')).toBeNull(); // no pinned demo location
    await fireEvent.press(screen.getByRole('button', { name: 'Bu kazı kayıtlı mı?' }));
    expect(await screen.findByText(/^Kayıtlı/)).toBeTruthy();
  });

  it('asks for a precise location and gives no result when the GPS error exceeds the buffer', async () => {
    location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    location.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 39.75, longitude: 39.6, accuracy: PERMIT_BUFFER_M + 25 } });
    await render(<PermitCheck data={onTime} today={today} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Bu kazı kayıtlı mı?' }));
    expect(await screen.findByText(/Konum yeterince hassas değil/)).toBeTruthy();
    expect(location.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: location.Accuracy.High });
    expect(screen.queryByText(/Ruhsatsız olabilir/)).toBeNull();
    expect(screen.queryByText(/^Kayıtlı/)).toBeNull();
    expect(screen.queryByRole('button', { name: "153'ü ara" })).toBeNull();
  });

  it('says when location permission is denied', async () => {
    location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false });
    await render(<PermitCheck data={onTime} today={today} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Bu kazı kayıtlı mı?' }));
    expect(await screen.findByText('Konum izni verilmedi.')).toBeTruthy();
  });
});
