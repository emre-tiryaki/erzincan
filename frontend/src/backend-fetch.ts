// Test helper: routes fetch to a fresh in-process backend (Fastify inject), so tests run the real API.
import { createRequire } from 'node:module';
import { demoData } from '../../shared/test-data.ts';

// The backend uses Node's native SQLite module. Load it in Node rather than through jsdom's Vite transform.
const { buildApp } = createRequire(import.meta.url)('../../backend/src/app.ts') as typeof import('../../backend/src/app.ts');

// Tests run against the test data; the real backend starts with an empty database.
export function useBackendFetch(content: Parameters<typeof buildApp>[2] = demoData) {
  const app = buildApp({ logger: false }, ':memory:', content);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await app.inject({
      method: (init?.method ?? 'GET') as 'GET',
      url: ((u) => u.pathname + u.search)(new URL(String(input))),
      headers: init?.headers as Record<string, string> | undefined,
      payload: init?.body as string | undefined,
    });
    return new Response(res.body, { status: res.statusCode, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return app;
}
