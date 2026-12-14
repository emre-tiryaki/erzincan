import { demoData } from '../../shared/test-data.ts';
import { describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';

describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });
});

describe('CORS', () => {
  it('allows the frontend dev origin', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'http://localhost:5173' } });

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('answers the preflight request', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/health',
      headers: { origin: 'http://localhost:5173', 'access-control-request-method': 'POST' },
    });

    expect(res.statusCode).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-methods']).toContain('POST');
  });

  it('does not allow other origins', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'http://evil.example' } });

    // The browser blocks the response because the allowed origin does not match its own.
    expect(res.headers['access-control-allow-origin']).not.toBe('http://evil.example');
  });
});

describe('error responses', () => {
  it('returns 404 in the common format for an unknown route', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    const res = await app.inject({ method: 'GET', url: '/nope' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Route GET /nope not found' } });
  });

  it('returns 400 in the common format for a validation error', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    app.post('/echo', { schema: { body: { type: 'object', required: ['days'] } } }, async () => ({}));
    const res = await app.inject({ method: 'POST', url: '/echo', payload: {} });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
    expect(res.json().error.message).toContain('days');
  });

  it('returns 400 in the common format for malformed JSON', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    app.post('/echo', async () => ({}));
    const res = await app.inject({
      method: 'POST',
      url: '/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{bad',
    });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: { code: 'BAD_REQUEST', message: expect.any(String) } });
  });

  it('returns 500 in the common format without leaking the internal message', async () => {
    const app = buildApp({ logger: false }, ':memory:', demoData);
    app.get('/boom', async () => {
      throw new Error('db password is hunter2');
    });
    const res = await app.inject({ method: 'GET', url: '/boom' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal Server Error' } });
  });
});
