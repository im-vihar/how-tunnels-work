import { defineConfig } from 'vite';

// base './' makes every link relative, so the built site works at a domain root
// or in a subfolder (like a GitHub Pages project site).
export default defineConfig({
  base: './',
});
