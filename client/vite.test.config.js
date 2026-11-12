import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Lib-Build für Tests: rendert TV-/Handy-Ansichten serverseitig (renderToStaticMarkup).
// Output ist ein selbstständiges CJS-Bundle (react-dom/server eingebündelt) → test/views/views.cjs
export default defineConfig({
  root: __dirname,
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/test-views.jsx',
      formats: ['cjs'],
      fileName: () => 'views.cjs',
    },
    outDir: '../test/views',
    emptyOutDir: true,
  },
});
