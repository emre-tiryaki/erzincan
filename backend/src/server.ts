import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';

const port = Number(process.env.PORT ?? 3000);
// The compiled entry point is dist/backend/src/server.js.
const defaultPath = fileURLToPath(
  new URL(import.meta.url.endsWith('.ts') ? '../data/demo.sqlite' : '../../../data/demo.sqlite', import.meta.url),
);
const app = buildApp({ logger: true }, process.env.DB_PATH ?? defaultPath);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().catch((err) => {
      app.log.error(err);
      process.exitCode = 1;
    });
  });
}

app.listen({ port, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
