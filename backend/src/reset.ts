import type { FastifyInstance } from 'fastify';
import type { DemoStore } from './demo-store.ts';
import { planResponseSchema } from './plan.ts';

// Clears the active delay so the demo can be replayed without restarting the server.
export async function resetRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post<{ Querystring: { streetId?: string; jobId?: string } }>(
    '/reset',
    { schema: { response: { 200: planResponseSchema } } },
    async ({ query }) => {
      const scope = query.streetId || (query.jobId ? store.jobStreet(query.jobId) : undefined);
      if (query.jobId && (!scope || store.jobStreet(query.jobId) !== scope)) {
        throw Object.assign(new Error('Unknown job for this street'), { statusCode: 400 });
      }
      store.reset(scope, query.jobId);
      return store.getPlan(scope);
    },
  );
}
