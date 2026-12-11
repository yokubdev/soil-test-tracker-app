/// <reference types="vitest/config" />
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Bare imports like `modules/summary` resolve from src, same as the tsconfig paths.
    alias: [
      {
        find: /^(components|config|layouts|lib|modules|pages|store|types)(\/|$)/,
        replacement: `${path.resolve(import.meta.dirname, 'src')}/$1$2`,
      },
    ],
  },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change less often than app code, so keep them in their own long-cached chunks.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'ui', test: /node_modules[\\/](@radix-ui|sonner|lucide-react|@floating-ui)[\\/]/ },
            { name: 'geo', test: /node_modules[\\/](@turf|papaparse)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
