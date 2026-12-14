import type { FastifyInstance } from 'fastify';
import type { DemoStore } from './demo-store.ts';
import { planResponseSchema } from './plan.ts';

// Clears the active delay so the demo can be replayed without restarting the server.
export async function resetRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post('/reset', { schema: { response: { 200: planResponseSchema } } }, async () => {
    store.reset();
    return store.getPlan();
  });
}
