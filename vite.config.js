import { defineConfig } from 'vite';
// Relative base so the build works on GitHub Pages (/bayRush/) and on any static host.
// 檔名帶內容雜湊：每次改版檔名不同，瀏覽器不會沿用舊檔而看到舊版。
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 3000, rollupOptions: { output: { entryFileNames: 'assets/game-[hash].js', assetFileNames: 'assets/[name]-[hash][extname]' } } }, server: { host: true } });
