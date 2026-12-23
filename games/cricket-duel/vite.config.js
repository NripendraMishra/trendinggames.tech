import { defineConfig } from 'vite';

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
export default defineConfig({
  base: './',
  server: { port: 5310 },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
