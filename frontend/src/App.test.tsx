import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { fetchOptions, replan } from './api.ts';

vi.mock('react-leaflet', () => ({
  MapContainer: () => <div aria-label="Erzincan sokak haritası" />,
  TileLayer: () => null,
  Marker: () => null,
  Polyline: () => null,
  Tooltip: () => null,
}));

const open = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};

describe('App demo flow', () => {
  it('opens on the map and goes to the plan', async () => {
    open('');
    expect(await screen.findByRole('heading', { name: 'Harita' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Planı Gör' }));
    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeInTheDocument();
    expect(screen.getByText('17. gün')).toBeInTheDocument();
  });

  it('assigns a job to a real street on the map', async () => {
    open('');
    expect(await screen.findByText('1 planlı sokak')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Sokak ara'), 'Ordu Caddesi');
    await userEvent.selectOptions(screen.getByLabelText('Sokak'), screen.getAllByRole('option', { name: 'Ordu Caddesi' })[0]);
    await userEvent.click(screen.getByRole('radio', { name: /Elektrik kablosu/ }));
    await userEvent.click(screen.getByRole('button', { name: 'İşi Ata' }));
    expect(await screen.findByRole('list', { name: 'Atanan işler' })).toHaveTextContent('Elektrik kablosu');
    expect(await screen.findByText('2 planlı sokak')).toBeInTheDocument();
  });

  it('shows the broken plan after a delay', async () => {
    open('plan');
    await userEvent.click(await screen.findByRole('button', { name: /Gecikme Bildir/ }));
    expect(await screen.findByText('Plan bozuldu')).toBeInTheDocument();
    const conflicts = screen.getByRole('alert', { name: 'Plan çakışmaları' });
    expect(conflicts).toHaveTextContent('İçme suyu hattı ile Kanalizasyon hattı çakışıyor.');
    expect(conflicts).toHaveTextContent('İçme suyu hattı ile Elektrik kablosu çakışıyor.');
  });

  it('updates the impact when the delay changes', async () => {
    open('gecikme');
    await userEvent.click(await screen.findByRole('button', { name: 'Gecikmeyi azalt' }));
    expect(screen.getByRole('status', { name: 'Gecikme süresi' })).toHaveTextContent('5 gün');
    await waitFor(() => expect(screen.getByRole('row', { name: 'İçme suyu hattı: gün 6–11' })).toBeInTheDocument());
    expect(screen.getByRole('alert', { name: 'Plan çakışmaları' })).toHaveTextContent('Elektrik kablosu');
    expect((await fetchOptions()).delay).toEqual({ jobId: 'icme-suyu', days: 5 });
  });

  it('compares options, highlights the recommended one and shows the AYKOME note', async () => {
    open('gecikme');
    await userEvent.click(await screen.findByRole('button', { name: 'Yeniden Planla' }));
    const a = await screen.findByRole('article', { name: 'Seçenek A' });
    const b = screen.getByRole('article', { name: 'Seçenek B' });
    const c = screen.getByRole('article', { name: 'Seçenek C' });
    expect(within(c).getByText('Önerilen')).toBeInTheDocument();
    expect(within(c).getByText('2 Mart 2027')).toBeInTheDocument();
    expect(within(c).getByText('92 gün')).toBeInTheDocument();
    expect(within(c).getByText('Kış kazı yasağından etkileniyor')).toBeInTheDocument();
    expect(within(b).getByText('30 Kasım 2026')).toBeInTheDocument();
    expect(within(a).queryByText('Önerilen')).toBeNull();
    expect(within(b).getByRole('alert')).toHaveTextContent('Teknik uygunluk doğrulanmadı');
    expect(within(c).getByText(/Gerekçe/)).toBeInTheDocument();
    expect(screen.getByText(/karar ve izin AYKOME/)).toBeInTheDocument();
    expect(screen.getByText(/sentetik birim tutarlarla/)).toBeInTheDocument();
  });

  it('asks for a delay before showing options', async () => {
    open('secenekler');
    expect(await screen.findByText(/önce bir gecikme bildirin/)).toBeInTheDocument();
  });

  it('shows the saved delay when reopening the options page without applying it again', async () => {
    await replan({ jobId: 'icme-suyu', days: 5 });
    const requests = vi.spyOn(globalThis, 'fetch');
    try {
      open('secenekler');
      expect(await screen.findByText('İçme suyu hattı gecikmesi: 5 gün')).toBeInTheDocument();
      expect(await screen.findByRole('article', { name: 'Seçenek A' })).toBeInTheDocument();
      expect(requests.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true);
    } finally {
      requests.mockRestore();
    }
  });

  it('resets back to the initial plan', async () => {
    open('gecikme');
    await userEvent.click(await screen.findByRole('button', { name: 'Yeniden Planla' }));
    await userEvent.click(await screen.findByRole('button', { name: /Sıfırla/ }));
    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeInTheDocument();
    expect(screen.queryByText('Plan bozuldu')).toBeNull();
    expect((await fetchOptions()).delay).toBeNull();
  });
});
