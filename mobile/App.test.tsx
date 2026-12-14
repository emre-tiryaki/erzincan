import { fireEvent, render, screen } from '@testing-library/react-native';
import App from './App';

beforeAll(() => jest.useFakeTimers({ now: new Date(2026, 11, 14) }));
afterAll(() => jest.useRealTimers());

describe('App', () => {
  it('lists streets with works in the neighborhood', async () => {
    await render(<App />);
    expect(screen.getByText('Fevzi Paşa Caddesi')).toBeTruthy();
    expect(screen.getByText('Ordu Caddesi')).toBeTruthy();
    expect(screen.queryByText('Ali Kemali Caddesi')).toBeNull();
  });

  it('opens a street with its works, delay and asphalt date', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByText('Fevzi Paşa Caddesi'));
    expect(screen.getByText(/6 gün gecikti/)).toBeTruthy();
    expect(screen.getByText('İçme suyu hattı')).toBeTruthy();
    expect(screen.getByText('Nihai asfalt')).toBeTruthy();
    expect(screen.getByText(/Asfalt/)).toBeTruthy();
    expect(screen.getAllByRole('progressbar')).toHaveLength(6);
  });

  it('goes back to the street list', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByText('Ordu Caddesi'));
    await fireEvent.press(screen.getByLabelText('Tüm sokaklar'));
    expect(screen.getByText('Fevzi Paşa Caddesi')).toBeTruthy();
  });

  it('says AYKOME decides', async () => {
    await render(<App />);
    expect(screen.getByText(/AYKOME/)).toBeTruthy();
  });
});
