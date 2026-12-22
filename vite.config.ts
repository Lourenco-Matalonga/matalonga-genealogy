import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // Older iPhones and in-app browsers. This lowers syntax only: missing methods are caught by `lib` in tsconfig.
    target: ['es2020', 'safari14', 'chrome87'],
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('node_modules') ? 'vendor' : undefined) },
    },
  },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
