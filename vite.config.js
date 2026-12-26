import { defineConfig } from 'vite';
// Relative base so the build works on GitHub Pages (/bayRush/) and on any static host.
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 3000 }, server: { host: true } });
