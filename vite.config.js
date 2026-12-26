import { defineConfig } from 'vite';
// Relative base so the build works on GitHub Pages (/bayRush/) and on any static host.
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 3000, rollupOptions: { output: { entryFileNames: 'assets/game.js', assetFileNames: 'assets/[name][extname]' } } }, server: { host: true } });
