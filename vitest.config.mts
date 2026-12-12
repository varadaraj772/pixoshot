import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/test/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'src/app/lib/**/*.ts',
        'src/app/services/**/*.ts',
        'src/app/hooks/**/*.ts',
        'src/app/components/references/ReferenceManager.tsx',
        'src/app/components/editor/BeforeAfterSlider.tsx',
        'src/app/components/editor/EditingSessionPanel.tsx',
        'src/app/components/generation/**/*.tsx',
        'src/server/**/*.ts',
      ],
      exclude: ['src/test/**'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
