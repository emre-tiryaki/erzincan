import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from './App';
import { delayed, onTime } from './src/fixtures.ts';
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

beforeAll(() => jest.useFakeTimers({ now: new Date(2026, 10, 16), doNotFake: ['nextTick', 'setImmediate'] }));
afterAll(() => jest.useRealTimers());
beforeEach(() => serve(delayed));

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

  it('says AYKOME decides', async () => {
    await render(<App />);
    expect(await screen.findByText(/AYKOME/)).toBeTruthy();
  });
});
