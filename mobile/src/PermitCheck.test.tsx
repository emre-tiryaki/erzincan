import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { onTime } from './fixtures.ts';
import { PermitCheck, PermitResult } from './PermitCheck.tsx';
import { checkPermit } from './permits.ts';

const today = new Date(2026, 10, 21);
const onStreet = { coords: { latitude: 39.746, longitude: 39.501 } }; // on the test street, which has works

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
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

  it('says when location permission is denied', async () => {
    location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false });
    await render(<PermitCheck data={onTime} today={today} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Bu kazı kayıtlı mı?' }));
    expect(await screen.findByText('Konum izni verilmedi.')).toBeTruthy();
  });
});
