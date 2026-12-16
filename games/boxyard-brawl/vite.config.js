import { defineConfig } from 'vite';
import { PATH } from './src/protocol.js';

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0 },
  server: { proxy: { [PATH]: { target: 'ws://127.0.0.1:8792', ws: true } } }, // the online server; on the live site nginx does this
});
