import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'FlowGL',
      formats: ['es', 'umd'],
      fileName: (format) => `flowgl.${format}.js`,
    },
  },
});
