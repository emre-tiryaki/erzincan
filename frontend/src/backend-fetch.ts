// Test helper: routes fetch to a fresh in-process backend (Fastify inject), so tests run the real API.
import { buildApp } from '../../backend/src/app.ts';

export function useBackendFetch() {
  const app = buildApp({ logger: false });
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
