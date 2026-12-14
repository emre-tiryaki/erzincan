import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { fetchOptions, fetchPlan, replan } from './api.ts';
import { demoAgencies, demoFutureJobs, demoStreets } from '../../shared/test-data.ts';
import { useBackendFetch } from './backend-fetch.ts';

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

  it('draws the streets from the database and lists the jobs recorded on them', async () => {
    open('');
    expect(await screen.findByText('1 planlı sokak')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    expect(await screen.findByRole('heading', { name: 'Renkli Çakıl Sokağı' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Kayıtlı işler' })).toHaveTextContent('Elektrik kablosu');
  });

  it('defines a job on a street from the map and saves it to the database', async () => {
    useBackendFetch({ streets: [demoStreets[0]], agencies: [], jobs: [] });
    open('');
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    expect(screen.getByRole('button', { name: 'İşi Kaydet' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /Fiber hat/ }));
    await userEvent.selectOptions(screen.getByLabelText('Kurum'), 'Yeni kurum…');
    await userEvent.type(screen.getByLabelText('Yeni kurum adı'), 'Bulut Örgü Telekom');
    await userEvent.type(screen.getByLabelText('Süre (gün)'), '2');
    await userEvent.type(screen.getByLabelText('Maliyet (TL)'), '60000');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Kaydet' }));

    expect(await screen.findByRole('list', { name: 'Kayıtlı işler' })).toHaveTextContent('Fiber hat');
    expect(screen.getByText('1 planlı sokak')).toBeInTheDocument();
    const { jobs, agencies } = await fetchPlan();
    expect(jobs).toMatchObject([{ type: 'Fiber hat', depth: 'shallow', depthMeters: 0.5, durationDays: 2, cost: 60000 }]);
    expect(agencies).toMatchObject([{ name: 'Bulut Örgü Telekom' }]);
  });

  it('plans a job saved with a start date and shows it on the Gantt chart', async () => {
    useBackendFetch({ streets: [demoStreets[0]], agencies: [], jobs: [] });
    open('');
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    const save = async (kind: RegExp, days: number, startDay: number, separate = false) => {
      await userEvent.click(screen.getByRole('radio', { name: kind }));
      await userEvent.selectOptions(screen.getByLabelText('Kurum'), 'Yeni kurum…');
      await userEvent.type(screen.getByLabelText('Yeni kurum adı'), 'Erzincan Belediyesi');
      await userEvent.type(screen.getByLabelText('Süre (gün)'), String(days));
      await userEvent.type(screen.getByLabelText('Maliyet (TL)'), '1000');
      for (let i = 0; i < startDay; i++)
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Başlangıç tarihi' }), { key: 'ArrowRight' });
      if (separate) await userEvent.click(screen.getByRole('checkbox', { name: 'Ayrı kazı olarak planla (ileri tarihli)' }));
      await userEvent.click(screen.getByRole('button', { name: 'İşi Kaydet' }));
      await waitFor(() => expect(screen.getByLabelText('Süre (gün)')).toHaveValue(null));
    };
    await save(/Doğalgaz/, 1, 0);
    await save(/Fiber hat/, 2, 1);
    await save(/Elektrik/, 3, 1, true);

    const { jobs, futureJobs } = await fetchPlan();
    expect(jobs.map((j) => j.type)).toEqual(['Doğalgaz arıza onarımı', 'Fiber hat']);
    expect(futureJobs).toMatchObject([{ type: 'Elektrik kablosu', plannedDay: 1 }]);
    window.location.hash = 'plan';
    expect(await screen.findByRole('row', { name: 'Fiber hat: gün 1–3' })).toBeInTheDocument();
  });

  it('warns before saving that a job will start later than chosen or push other jobs back', async () => {
    useBackendFetch({ streets: [demoStreets[0]], agencies: [], jobs: [] });
    open('');
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    const fill = async (kind: RegExp, days: number, startDay: number) => {
      await userEvent.click(screen.getByRole('radio', { name: kind }));
      await userEvent.selectOptions(screen.getByLabelText('Kurum'), 'Yeni kurum…');
      await userEvent.type(screen.getByLabelText('Yeni kurum adı'), 'Erzincan Belediyesi');
      await userEvent.type(screen.getByLabelText('Süre (gün)'), String(days));
      await userEvent.type(screen.getByLabelText('Maliyet (TL)'), '1000');
      for (let i = 0; i < startDay; i++)
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Başlangıç tarihi' }), { key: 'ArrowRight' });
    };
    await fill(/Fiber hat/, 2, 0);
    await userEvent.click(screen.getByRole('button', { name: 'İşi Kaydet' }));
    await waitFor(() => expect(screen.getByLabelText('Süre (gün)')).toHaveValue(null));

    // The street is dug for the fiber line on days 0–1: a shallow job chosen for day 1 waits until day 2.
    await fill(/Elektrik/, 1, 1);
    const preview = () => screen.getByRole('status', { name: 'Plan önizlemesi' });
    await waitFor(() => expect(preview()).toHaveTextContent('Seçilen tarihten 1 gün sonra başlayacak'));
    expect((await fetchPlan()).jobs).toHaveLength(1);

    // A deep line goes first and pushes the fiber line back.
    await userEvent.click(screen.getByRole('radio', { name: /İçme suyu/ }));
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Başlangıç tarihi' }), { key: 'ArrowLeft' });
    await waitFor(() => expect(preview()).toHaveTextContent('Fiber hat'));
    expect(preview()).toHaveTextContent('+1 gün');
    expect(preview()).not.toHaveTextContent('Seçilen tarihten');
  });

  it('offers a job saved on the map for a delay without a reload', async () => {
    useBackendFetch({ streets: [demoStreets[0]], agencies: [], jobs: [] });
    open('');
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    await userEvent.click(screen.getByRole('radio', { name: /Fiber hat/ }));
    await userEvent.selectOptions(screen.getByLabelText('Kurum'), 'Yeni kurum…');
    await userEvent.type(screen.getByLabelText('Yeni kurum adı'), 'Bulut Örgü Telekom');
    await userEvent.type(screen.getByLabelText('Süre (gün)'), '2');
    await userEvent.type(screen.getByLabelText('Maliyet (TL)'), '60000');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Kaydet' }));
    await screen.findByRole('list', { name: 'Kayıtlı işler' });
    window.location.hash = 'gecikme';
    expect(await screen.findByRole('button', { name: 'Yeniden Planla' })).toBeInTheDocument();
    expect(screen.queryByText('İlk planda geciktirilebilecek iş yok.')).toBeNull();
  });

  it('shows the server error when a job cannot be saved', async () => {
    open('');
    fireEvent.click(await screen.findByRole('button', { name: 'Renkli Çakıl Sokağı' }));
    await userEvent.click(screen.getByRole('radio', { name: /Nihai asfalt/ }));
    await userEvent.selectOptions(screen.getByLabelText('Kurum'), 'Yeni kurum…');
    await userEvent.type(screen.getByLabelText('Yeni kurum adı'), 'Belediye');
    await userEvent.type(screen.getByLabelText('Süre (gün)'), '2');
    await userEvent.type(screen.getByLabelText('Maliyet (TL)'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'İşi Kaydet' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Plan kurulamadı');
  });

  it('lists later dated jobs on the plan page when the initial plan has none', async () => {
    useBackendFetch({ streets: [demoStreets[0]], agencies: demoAgencies, jobs: demoFutureJobs });
    open('plan');
    expect(await screen.findByText('İlk planda iş yok.')).toBeInTheDocument();
    expect(screen.queryByText('Veritabanında kayıtlı iş yok.')).toBeNull();
    expect(screen.getByRole('row', { name: 'Fiber hat genişletme: gün 150–152' })).toHaveTextContent('İleri tarihli · ayrı kazı');
  });

  it('shows nothing made up when the database is empty', async () => {
    useBackendFetch({ streets: [], agencies: [], jobs: [] });
    open('');
    expect(await screen.findByText('0 planlı sokak')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /Sokağı|Caddesi/ })).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Planı Gör' }));
    expect(await screen.findByText('Veritabanında kayıtlı iş yok.')).toBeInTheDocument();
  });

  it('loads the demo jobs onto a real street of an empty database in one click', async () => {
    const fevzi = { id: 'fevzi-pasa-caddesi', name: 'Fevzi Paşa Caddesi', lines: demoStreets[0].lines };
    useBackendFetch({ streets: [fevzi], agencies: [], jobs: [] });
    open('');
    await userEvent.click(await screen.findByRole('button', { name: 'Demo verisini yükle' }));
    expect(await screen.findByText('1 planlı sokak')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demo verisini yükle' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Çakışma riski/ })).toHaveLength(2);
    window.location.hash = 'gecikme';
    expect(await screen.findByRole('button', { name: 'Yeniden Planla' })).toBeInTheDocument();
  });

  it('hides the demo button when the database already has jobs', async () => {
    open('');
    await screen.findByText('1 planlı sokak');
    expect(screen.queryByRole('button', { name: 'Demo verisini yükle' })).toBeNull();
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

  it('keeps the impact on screen while a changed delay is replanned', async () => {
    open('gecikme');
    await screen.findByText('Plan bozuldu');
    fireEvent.click(screen.getByRole('button', { name: 'Gecikmeyi azalt' }));
    expect(screen.getByText('Plan bozuldu')).toBeInTheDocument();
    expect(screen.queryByText('Yükleniyor…')).toBeNull();
    await waitFor(() => expect(screen.getByRole('row', { name: 'İçme suyu hattı: gün 6–11' })).toBeInTheDocument());
  });

  it('compares options, highlights the recommended one and shows the AYKOME note', async () => {
    open('gecikme');
    // The button stays disabled until the delay is replanned.
    await screen.findByText('Plan bozuldu');
    await userEvent.click(screen.getByRole('button', { name: 'Yeniden Planla' }));
    const a = await screen.findByRole('article', { name: 'Seçenek A' });
    const b = screen.getByRole('article', { name: 'Seçenek B' });
    const c = screen.getByRole('article', { name: 'Seçenek C' });
    expect(within(c).getByText('Önerilen')).toBeInTheDocument();
    expect(within(c).getByText('27 Kasım 2026')).toBeInTheDocument();
    expect(within(c).getByText('2 gün')).toBeInTheDocument();
    expect(within(c).queryByText('Kış kazı yasağından etkileniyor')).toBeNull();
    expect(within(a).getByText('Kış kazı yasağından etkileniyor')).toBeInTheDocument();
    expect(within(b).getByText('25 Kasım 2026')).toBeInTheDocument();
    expect(within(a).queryByText('Önerilen')).toBeNull();
    expect(within(b).getByRole('alert')).toHaveTextContent('Teknik uygunluk doğrulanmadı');
    expect(within(c).getByText(/Gerekçe/)).toBeInTheDocument();
    expect(screen.getByText(/karar ve izin AYKOME/)).toBeInTheDocument();
    expect(screen.getByText(/birim tutarlar/)).toBeInTheDocument();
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
      expect(await screen.findByText('Renkli Çakıl Sokağı · İçme suyu hattı gecikmesi: 5 gün')).toBeInTheDocument();
      expect(await screen.findByRole('article', { name: 'Seçenek A' })).toBeInTheDocument();
      expect(requests.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true);
    } finally {
      requests.mockRestore();
    }
  });

  it('resets back to the initial plan', async () => {
    open('gecikme');
    await screen.findByText('Plan bozuldu');
    await userEvent.click(screen.getByRole('button', { name: 'Yeniden Planla' }));
    await userEvent.click(await screen.findByRole('button', { name: /Sıfırla/ }));
    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeInTheDocument();
    expect(screen.queryByText('Plan bozuldu')).toBeNull();
    expect((await fetchOptions()).delay).toBeNull();
  });
});
