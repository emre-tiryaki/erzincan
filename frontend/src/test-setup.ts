import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach, beforeEach } from 'vitest';
import { useBackendFetch } from './backend-fetch.ts';

MotionGlobalConfig.skipAnimations = true;

window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

// Every test talks to its own fresh backend, so the server-side delay never leaks between tests.
beforeEach(() => {
  useBackendFetch();
});

afterEach(() => {
  cleanup();
  window.location.hash = '';
});
