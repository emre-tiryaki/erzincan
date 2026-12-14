import { describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';

describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const app = buildApp({ logger: false });
    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('returns 404 for an unknown route', async () => {
    const app = buildApp({ logger: false });
    const res = await app.inject({ method: 'GET', url: '/nope' });

    expect(res.statusCode).toBe(404);
  });
});
