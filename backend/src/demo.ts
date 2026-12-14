import type { FastifyInstance } from 'fastify';
import type { DemoStore } from './demo-store.ts';
import { planResponseSchema } from './plan.ts';

// The real street the demo jobs are put on.
export const DEMO_STREET = 'fevzi-pasa-caddesi';

// Loads the demo jobs into an empty database for the jury demo and returns the plan data with them.
export async function demoRoutes(app: FastifyInstance, { store }: { store: DemoStore }) {
  app.post(
    '/demo',
    {
      schema: {
        response: {
          200: planResponseSchema,
          409: {
            type: 'object',
            properties: {
              error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } },
            },
          },
        },
      },
    },
    async (_req, reply) => {
      if (!store.loadDemo(DEMO_STREET)) {
        return reply.status(409).send({
          error: {
            code: 'NOT_EMPTY',
            message: 'Veritabanında kayıtlı iş var; demo yalnızca boş veritabanına yüklenir.',
          },
        });
      }
      return store.getPlan();
    },
  );
}
