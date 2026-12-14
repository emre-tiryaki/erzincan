import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';
import App from './App';
import { delayed, onTime, withSideStreet } from './src/fixtures.ts';
import type { ServerData } from './src/neighborhood.ts';

const respond = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

// Serves GET /plan and GET /options from the given server state.
function serve(data: ServerData) {
  globalThis.fetch = jest.fn((url: string) =>
    String(url).endsWith('/plan')
      ? respond({ jobs: data.jobs, plan: data.plan, agencies: data.agencies, streets: data.streets, startDate: data.startDate })
      : respond({ delay: data.delay, options: data.options }),
  ) as jest.Mock;
}

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { High: 4 },
}));
const location = jest.requireMock('expo-location');

beforeAll(() => jest.useFakeTimers({ now: new Date(2026, 10, 16), doNotFake: ['nextTick', 'setImmediate'] }));
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  serve(delayed);
  location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false });
});

describe('App', () => {
  it('loads the plan and the active delay from the API', async () => {
    await render(<App />);
    expect(await screen.findByText('Renkli Çakıl Sokağı')).toBeTruthy();
    const urls = (globalThis.fetch as jest.Mock).mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.endsWith('/plan'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/options'))).toBe(true);
  });

  it('lists streets with works in the neighborhood', async () => {
    await render(<App />);
    expect(await screen.findByText('Renkli Çakıl Sokağı')).toBeTruthy();
    expect(screen.queryByText('Sessiz Sokak')).toBeNull(); // in the database, but no works
  });

  it('opens a street with its works, delay and asphalt date', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByText('Renkli Çakıl Sokağı'));
    expect(screen.getByText(/97 gün gecikti/)).toBeTruthy();
    expect(screen.getByText('İçme suyu hattı')).toBeTruthy();
    expect(screen.getByText('Nihai asfalt')).toBeTruthy();
    expect(screen.getByText(/Asfalt/)).toBeTruthy();
    expect(screen.getAllByRole('progressbar')).toHaveLength(6);
  });

  it('shows no delay while the server has none', async () => {
    serve(onTime);
    await render(<App />);
    await fireEvent.press(await screen.findByText('Renkli Çakıl Sokağı'));
    expect(screen.queryByText(/gecikti/)).toBeNull();
  });

  it('uses the agency name returned by the API', async () => {
    serve({ ...onTime, agencies: [{ id: 'su-kanalizasyon', name: 'Yeni Su Kurumu' }] });
    await render(<App />);
    await fireEvent.press(await screen.findByText('Renkli Çakıl Sokağı'));
    expect(screen.getByText(/Yeni Su Kurumu/)).toBeTruthy();
  });

  it('goes back to the street list', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByText('Renkli Çakıl Sokağı'));
    await fireEvent.press(screen.getByLabelText('Tüm sokaklar'));
    expect(screen.getByText('Renkli Çakıl Sokağı')).toBeTruthy();
  });

  it('says when the server cannot be reached and retries', async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed'))) as jest.Mock;
    await render(<App />);
    expect(await screen.findByText(/Sunucuya ulaşılamadı/)).toBeTruthy();
    serve(delayed);
    await fireEvent.press(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByText('Renkli Çakıl Sokağı')).toBeTruthy();
  });

  it('warns when a refresh fails after the first load and keeps the last data', async () => {
    await render(<App />);
    expect(await screen.findByText('Renkli Çakıl Sokağı')).toBeTruthy();
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed'))) as jest.Mock;
    const [sheet] = screen.container.queryAll((n) => n.props.refreshControl != null);
    await act(() => sheet.props.refreshControl.props.onRefresh());
    expect(screen.getByText('Güncellenemedi, son veri gösteriliyor')).toBeTruthy();
    expect(screen.getByText('Renkli Çakıl Sokağı')).toBeTruthy();
  });

  it('shows only what the database has: nothing when it is empty', async () => {
    serve({ ...onTime, streets: [], jobs: [], agencies: [], plan: { ...onTime.plan, jobs: [] } });
    await render(<App />);
    expect(await screen.findByText('Kayıtlı kazı çalışması yok.')).toBeTruthy();
    expect(screen.queryByText(/sentetik/)).toBeNull();
  });

  it('lists the nearest works first with their distance when location is allowed', async () => {
    serve(withSideStreet(350));
    location.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    location.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 39.746 + 400 / 111_320, longitude: 39.501 } });
    await render(<App />);
    expect(await screen.findByText('50 m')).toBeTruthy();
    const names = screen.getAllByText(/^(Yan Sokak|Renkli Çakıl Sokağı)$/).map((n) => n.props.children);
    expect(names).toEqual(['Yan Sokak', 'Renkli Çakıl Sokağı']);
  });

  it('keeps the default order without location permission', async () => {
    serve(withSideStreet(350));
    await render(<App />);
    expect(await screen.findByText('Yan Sokak')).toBeTruthy();
    const names = screen.getAllByText(/^(Yan Sokak|Renkli Çakıl Sokağı)$/).map((n) => n.props.children);
    expect(names).toEqual(['Renkli Çakıl Sokağı', 'Yan Sokak']);
    expect(screen.queryByText(/ m$/)).toBeNull();
  });

  it('explains the map colours', async () => {
    await render(<App />);
    expect(await screen.findByText('Çalışma yok')).toBeTruthy();
  });

  it('reloads the plan when the app comes back to the foreground', async () => {
    await render(<App />);
    expect(await screen.findByText('Renkli Çakıl Sokağı')).toBeTruthy();
    const planCalls = () => (globalThis.fetch as jest.Mock).mock.calls.filter(([u]) => String(u).endsWith('/plan')).length;
    const before = planCalls();
    const [, onChange] = jest.mocked(AppState.addEventListener).mock.calls.findLast(([type]) => type === 'change')!;
    await act(async () => onChange('active'));
    expect(planCalls()).toBe(before + 1);
  });

  it('says AYKOME decides', async () => {
    await render(<App />);
    expect(await screen.findByText(/AYKOME/)).toBeTruthy();
  });
});
