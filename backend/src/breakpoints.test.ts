import { describe, expect, it } from 'vitest';
import { findBreakpoints } from '../../planner/src/planner.ts';
import { demoData, demoJobs, demoWinterBan } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';

const get = (url: string) => buildApp({ logger: false }, ':memory:', demoData).inject({ method: 'GET', url });

describe('GET /breakpoints', () => {
  it('returns the 0–60 day bands for the water job', async () => {
    const res = await get('/breakpoints?jobId=icme-suyu');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      jobId: 'icme-suyu',
      maxDays: 60,
      bands: findBreakpoints(demoJobs, 'icme-suyu', demoWinterBan, 60),
    });
    expect(res.json().bands).toMatchObject([
      { fromDays: 0, toDays: 4, kind: 'absorbed', label: 'Plan esner' },
      { fromDays: 5, toDays: 9, kind: 'extra-digs', label: '+1 kazı' },
      { fromDays: 10, toDays: 60, kind: 'winter-ban', label: 'Kış yasağına girer, iş bahara kalır' },
    ]);
  });

  it('returns 400 VALIDATION_ERROR without a jobId', async () => {
    const res = await get('/breakpoints');

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 BAD_REQUEST for an unknown job', async () => {
    const res = await get('/breakpoints?jobId=yok');

    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: { code: 'BAD_REQUEST', message: 'Unknown job: yok' } });
  });

  it('returns 404 in the common format for POST /breakpoints', async () => {
    const res = await buildApp({ logger: false }, ':memory:', demoData).inject({ method: 'POST', url: '/breakpoints' });

    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});
