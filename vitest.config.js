import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// esbuild выключен: TS/TSX в тестах трансформируется через Babel
// (@vitejs/plugin-react с пресетами), как и в vite.config.js.
export default defineConfig({
  esbuild: false,
  plugins: [
    react({
      babel: {
        babelrc: false,
        configFile: false,
        presets: [
          ['@babel/preset-typescript', { isTSX: true, allExtensions: true, allowDeclareFields: true }],
          ['@babel/preset-react', { runtime: 'automatic' }],
        ],
        plugins: [],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.mjs', 'extensions/**/*.test.mjs'],
    pool: 'threads',
    deps: {
      optimizer: {
        ssr: { enabled: false },
      },
    },
  },
});
