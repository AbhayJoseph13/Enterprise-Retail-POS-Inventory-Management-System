import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      mongoose: path.resolve(import.meta.dirname, 'test/mocks/mongoose.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
