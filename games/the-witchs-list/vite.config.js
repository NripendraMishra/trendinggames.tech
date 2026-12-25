import { defineConfig } from 'vite';

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
// esnext: main.js waits for its models with a top-level await.
export default defineConfig({
  base: './',
  build: { target: 'esnext' },
  server: { port: 5330 },
});
