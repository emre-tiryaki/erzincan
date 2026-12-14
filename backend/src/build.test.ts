import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const backendDir = fileURLToPath(new URL('..', import.meta.url));
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const startScript = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts.start;

// Builds with tsc, then runs the built server the way `npm start` does.
describe('build', () => {
  it('compiles and the built server answers /health', { timeout: 30_000 }, async () => {
    execFileSync(process.execPath, [tsc], { cwd: backendDir, stdio: 'pipe' });

    const port = '3999';
    const [cmd, ...args] = startScript.split(' ');
    const server = spawn(cmd === 'node' ? process.execPath : cmd, args, {
      cwd: backendDir,
      env: { ...process.env, PORT: port, DB_PATH: ':memory:' },
    });
    try {
      let res: Response | undefined;
      for (let i = 0; i < 50 && !res; i++) {
        res = await fetch(`http://localhost:${port}/health`).catch(() => undefined);
        if (!res) await new Promise((r) => setTimeout(r, 100));
      }
      expect(res?.status).toBe(200);
    } finally {
      server.kill();
    }
  });
});
