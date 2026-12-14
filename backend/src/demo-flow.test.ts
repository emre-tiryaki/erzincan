import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoData, demoDelay } from '../../shared/test-data.ts';
import { buildApp } from './app.ts';
import type { Option, Plan } from './domain/types.ts';

// End-to-end demo flow over real HTTP, the way the frontend calls it:
// initial plan → water job delayed → plan breaks → options → reset → replay.
const origin = 'http://localhost:5173';
const app = buildApp({ logger: false }, ':memory:', demoData);
let base = '';

async function call(method: 'GET' | 'POST', path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { origin, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  expect(res.status, `${method} ${path}`).toBe(200);
  expect(res.headers.get('access-control-allow-origin')).toBe(origin);
  return res.json();
}

beforeAll(async () => {
  await app.listen({ port: 0, host: '127.0.0.1' });
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
});
afterAll(() => app.close());

describe('demo flow', () => {
  it('runs /plan → /delay → /options → /reset and replays without a restart', async () => {
    // 1. Initial plan, no options yet.
    const initial = (await call('GET', '/plan')) as { plan: Plan };
    expect(initial.plan.jobs.length).toBeGreaterThan(0);
    expect(await call('GET', '/options')).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });

    // 2. The water job is delayed and the plan breaks.
    const broken = await call('POST', '/delay', demoDelay);
    expect(broken.delay).toEqual(demoDelay);
    expect(broken.conflicts.length).toBeGreaterThan(0);
    expect(broken.conflicts.every((c: { jobId: string }) => c.jobId === demoDelay.jobId)).toBe(true);

    // 3. At least two options, each with its costs and rationale, and at least one that keeps every rule.
    const { delay, options, excluded } = (await call('GET', '/options')) as {
      delay: unknown;
      options: Option[];
      excluded: unknown[];
    };
    expect(delay).toEqual(demoDelay);
    expect(options.length).toBeGreaterThanOrEqual(2);
    for (const o of options) {
      expect(o.rationale).toMatch(/\S/);
      expect(o.cost).toBeGreaterThan(0);
      expect(o.finishDay).toBeGreaterThanOrEqual(initial.plan.finishDay);
    }
    expect(options.some((o) => o.violations.length === 0)).toBe(true);

    // 4. Reset brings back the initial plan and clears the options.
    expect(await call('POST', '/reset')).toEqual(initial);
    expect(await call('GET', '/options')).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });

    // 5. The demo replays with the same results.
    expect(await call('POST', '/delay', demoDelay)).toEqual(broken);
    expect(await call('GET', '/options')).toEqual({ delay, options, excluded, streetIds: ['demo-sokak'] });
  });
});
