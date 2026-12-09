import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (f) => fileURLToPath(new URL(f, import.meta.url));

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
export default defineConfig({
  base: './',
  // two pages, same game: Soul Serpent .io (horror, the main one) at ./ and Snake Mela .io (classic) at ./classic/
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { input: { main: page('./index.html'), classic: page('./classic/index.html') } },
  },
});
