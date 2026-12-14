import { fireEvent, render, screen } from '@testing-library/react-native';
import App from './App';
import { delayed, onTime } from './src/fixtures.ts';
import type { ServerData } from './src/neighborhood.ts';

const respond = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

// Serves GET /plan and GET /options from the given server state.
function serve(data: ServerData) {
  globalThis.fetch = jest.fn((url: string) => {
    const parsed = new URL(url);
    const id = parsed.searchParams.get('id') ?? parsed.searchParams.get('streetId');
    const plan = data.plans.find((entry) => entry.road.id === id);
    switch (parsed.pathname) {
      case '/street-plans': return respond(data.plans.map(({ road }) => ({ id: road.id, name: road.name })));
      case '/streets': return respond(data.roads.filter((road) => road.id === id));
      case '/permit-areas': return respond(data.permitAreas);
      case '/plan': return respond({ ...plan?.data, agencies: data.agencies });
      default: return respond({ delay: plan?.delay ?? null, options: [] });
    }
  }) as jest.Mock;
}

beforeAll(() => jest.useFakeTimers({ now: new Date(2026, 11, 14), doNotFake: ['nextTick', 'setImmediate'] }));
afterAll(() => jest.useRealTimers());
beforeEach(() => serve(delayed));

describe('App', () => {
  it('loads the plan and the active delay from the API', async () => {
    await render(<App />);
    expect(await screen.findByText('Fevzi Paşa Caddesi')).toBeTruthy();
    const urls = (globalThis.fetch as jest.Mock).mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => new URL(u).pathname === '/plan')).toBe(true);
    expect(urls.some((u) => new URL(u).pathname === '/options')).toBe(true);
  });

  it('lists streets with works in the neighborhood', async () => {
    await render(<App />);
    expect(await screen.findByText('Fevzi Paşa Caddesi')).toBeTruthy();
    expect(screen.getByText('Ordu Caddesi')).toBeTruthy();
    expect(screen.queryByText('Ali Kemali Caddesi')).toBeNull();
  });

  it('opens a street with its works, delay and asphalt date', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByText('Fevzi Paşa Caddesi'));
    expect(screen.getByText(/6 gün gecikti/)).toBeTruthy();
    expect(screen.getByText('İçme suyu hattı')).toBeTruthy();
    expect(screen.getByText('Nihai asfalt')).toBeTruthy();
    expect(screen.getByText(/Asfalt/)).toBeTruthy();
    expect(screen.getAllByRole('progressbar')).toHaveLength(6);
  });

  it('shows no delay while the server has none', async () => {
    serve(onTime);
    await render(<App />);
    await fireEvent.press(await screen.findByText('Fevzi Paşa Caddesi'));
    expect(screen.queryByText(/gecikti/)).toBeNull();
  });

  it('uses the agency name returned by the API', async () => {
    serve({ ...onTime, agencies: [{ id: 'su-kanalizasyon', name: 'Yeni Su Kurumu' }] });
    await render(<App />);
    await fireEvent.press(await screen.findByText('Ordu Caddesi'));
    expect(screen.getByText(/Yeni Su Kurumu/)).toBeTruthy();
  });

  it('goes back to the street list', async () => {
    await render(<App />);
    await fireEvent.press(await screen.findByText('Ordu Caddesi'));
    await fireEvent.press(screen.getByLabelText('Tüm sokaklar'));
    expect(screen.getByText('Fevzi Paşa Caddesi')).toBeTruthy();
  });

  it('says when the server cannot be reached and retries', async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed'))) as jest.Mock;
    await render(<App />);
    expect(await screen.findByText(/Sunucuya ulaşılamadı/)).toBeTruthy();
    serve(delayed);
    await fireEvent.press(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByText('Fevzi Paşa Caddesi')).toBeTruthy();
  });

  it('says AYKOME decides', async () => {
    await render(<App />);
    expect(await screen.findByText(/AYKOME/)).toBeTruthy();
  });
});
