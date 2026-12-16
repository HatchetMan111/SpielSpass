import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = (p) => resolve(dirname(fileURLToPath(import.meta.url)), p);

// Multi-Page-Build: Startseite, TV-Host, Handy-Controller, Admin → dist/ (wird committed)
export default defineConfig({
  root: __dirname,
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: R('index.html'),
        tv: R('tv.html'),
        play: R('play.html'),
        admin: R('admin.html'),
      },
    },
  },
});
