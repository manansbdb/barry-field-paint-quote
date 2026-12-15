import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/barry-field-paint-quote/',
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('jspdf')) return 'pdf';
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['input-switch-polyfill'],
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
