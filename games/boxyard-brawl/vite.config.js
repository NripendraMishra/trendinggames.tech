import { defineConfig } from 'vite';

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
