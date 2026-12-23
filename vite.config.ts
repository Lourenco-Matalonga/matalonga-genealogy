import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // Older iPhones and in-app browsers. This lowers syntax only: missing methods are caught by `lib` in tsconfig.
    target: ['es2020', 'safari14', 'chrome87'],
    rollupOptions: {
      output: {
        // The dataset is as large as the code and changes on its own, so it is cached on its own.
        manualChunks: (id) => (id.includes('node_modules') ? 'vendor' : /\/data\/[^/]+\.json$/.test(id) ? 'data' : undefined),
      },
    },
  },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
