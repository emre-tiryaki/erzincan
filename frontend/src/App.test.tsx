import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { demoJobs } from '../../shared/demo-data.ts';
import App from './App.tsx';

const planResponse = {
  jobs: demoJobs,
  plan: {
    jobs: [
      { jobId: 'dogalgaz-ariza', startDay: 0, endDay: 1 },
      { jobId: 'icme-suyu', startDay: 1, endDay: 6 },
    ],
    finishDay: 17,
    excavationCount: 1,
    cost: 950000,
  },
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('loads the plan from /plan and lists the scheduled jobs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(planResponse)));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    expect(screen.getByText('Plan yükleniyor…')).toBeTruthy();
    expect(await screen.findByText('Doğalgaz arıza onarımı')).toBeTruthy();
    expect(screen.getByText('İçme suyu hattı')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3000/plan', undefined);
  });

  it('shows an error when the plan cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    render(<App />);

    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
