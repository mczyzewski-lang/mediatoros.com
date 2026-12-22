import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base so dist/index.html can be dropped into any folder or iframe.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    cssCodeSplit: false,
    assetsInlineLimit: 1024 * 1024,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
