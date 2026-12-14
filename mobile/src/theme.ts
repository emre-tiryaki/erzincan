import type { Tone } from './shared.ts';

// Same tokens as frontend/src/index.css, so the app looks like the web panel.
export const color = {
  accent: '#007aff',
  bg: '#f5f5f7',
  surface: '#ffffff',
  surfaceVariant: '#f0f0f2',
  onSurface: '#1d1d1f',
  onSurfaceVariant: '#5d5e60',
  outlineVariant: '#e2e2e4',
  muted: '#8e8e93',
  planned: '#ff9500',
};

export const tone: Record<Tone, { fg: string; tint: string; text: string }> = {
  accent: { fg: '#007aff', tint: '#edf0ff', text: '#004493' },
  warning: { fg: '#ae6500', tint: '#ffeee1', text: '#6a3b00' },
  danger: { fg: '#df342a', tint: '#ffedea', text: '#930005' },
  success: { fg: '#24883d', tint: '#c6ffc5', text: '#003911' },
};

export const radius = { sm: 8, md: 12, lg: 16 };
