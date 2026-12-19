/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { serviceWorker } from './build/swPlugin';

export default defineConfig({
  // Relative asset URLs, so the build works from any sub-path of a static host.
  base: './',
  plugins: [react(), serviceWorker()],
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
