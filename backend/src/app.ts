import cors from '@fastify/cors';
import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import { breakpointsRoutes } from './breakpoints.ts';
import { delayRoutes } from './delay.ts';
import { demoRoutes } from './demo.ts';
import { jobsRoutes } from './jobs.ts';
import type { DatabaseContent } from './database.ts';
import { createDemoStore } from './demo-store.ts';
import { optionsRoutes } from './options.ts';
import { planRoutes } from './plan.ts';
import { resetRoutes } from './reset.ts';

// Every error response has this shape: { error: { code, message } }.
function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

// content: records for a new database (tests only); the app itself starts empty.
export function buildApp(
  opts: FastifyServerOptions = { logger: true },
  dbPath = ':memory:',
  content?: DatabaseContent,
) {
  const app = Fastify(opts);

  app.register(cors, { origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' });

  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (err.validation) {
      return reply.status(400).send(errorBody('VALIDATION_ERROR', err.message));
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) {
      req.log.error(err);
      return reply.status(500).send(errorBody('INTERNAL_ERROR', 'Internal Server Error'));
    }
    return reply.status(status).send(errorBody('BAD_REQUEST', err.message));
  });

  app.setNotFoundHandler((req, reply) => {
    reply.status(404).send(errorBody('NOT_FOUND', `Route ${req.method} ${req.url} not found`));
  });

  app.get('/health', async () => ({ status: 'ok' }));
  const store = createDemoStore(dbPath, content);
  app.addHook('onClose', async () => store.close());
  app.register(planRoutes, { store });
  app.register(delayRoutes, { store });
  app.register(resetRoutes, { store });
  app.register(optionsRoutes, { store });
  app.register(breakpointsRoutes, { store });
  app.register(jobsRoutes, { store });
  app.register(demoRoutes, { store });

  return app;
}
