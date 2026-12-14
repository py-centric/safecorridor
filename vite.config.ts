import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist-afrihost',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
  },
});
