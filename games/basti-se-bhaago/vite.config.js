import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (f) => fileURLToPath(new URL(f, import.meta.url));

// Relative base so the build works at any path (own site sub-folder or a portal iframe).
export default defineConfig({
  base: './',
  // two pages, same game: normal (the village by day) at ./ and the horror version at ./horror/
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { input: { main: page('./index.html'), horror: page('./horror/index.html') } },
  },
});
