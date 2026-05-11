import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@my-figma-engine/flowgl': fileURLToPath(new URL('./packages/flowgl/src/index.ts', import.meta.url)),
    },
  },
});
