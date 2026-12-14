import { defineConfig } from 'vitest/config';

// Only run sources; `npm run build` also compiles the test files into dist/.
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
