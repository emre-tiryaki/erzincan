import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getOptions, getPlan, postDelay, postReset } from './api.ts';

const BASE = 'http://localhost:3000';

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('getPlan fetches GET /plan and returns the body', async () => {
    const body = { jobs: [], plan: { jobs: [], finishDay: 0, excavationCount: 0, cost: 0 } };
    const fetchMock = mockFetch(200, body);

    await expect(getPlan()).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/plan`, undefined);
  });

  it('postDelay sends the delay as JSON to POST /delay', async () => {
    const body = { delay: { jobId: 'icme-suyu', days: 6 }, jobs: [], conflicts: [] };
    const fetchMock = mockFetch(200, body);

    await expect(postDelay({ jobId: 'icme-suyu', days: 6 })).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/delay`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jobId: 'icme-suyu', days: 6 }),
    });
  });

  it('getOptions fetches GET /options', async () => {
    const body = { delay: null, options: [] };
    const fetchMock = mockFetch(200, body);

    await expect(getOptions()).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/options`, undefined);
  });

  it('postReset sends POST /reset without a body', async () => {
    const body = { jobs: [], plan: { jobs: [], finishDay: 0, excavationCount: 0, cost: 0 } };
    const fetchMock = mockFetch(200, body);

    await expect(postReset()).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/reset`, { method: 'POST' });
  });

  it('throws ApiError with the code, message and status of an error response', async () => {
    mockFetch(400, { error: { code: 'BAD_REQUEST', message: 'Unknown job: yok' } });

    const error = await postDelay({ jobId: 'yok', days: 4 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'BAD_REQUEST', message: 'Unknown job: yok' });
  });
});
