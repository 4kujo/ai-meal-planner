import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { magnitPlugin } from './server/magnit.mjs';

// esbuild отключён: трансформация TSX идёт через Babel (@vitejs/plugin-react
// с пресетами typescript+react), минификация — через terser. Это позволяет
// собирать проект в средах, где запуск дочерних процессов с пайпами запрещён.
// base './' — относительные пути ассетов, чтобы сайт работал на GitHub Pages
// и любом другом статическом хостинге в подпапке.
export default defineConfig({
  base: './',
  plugins: [
    magnitPlugin(),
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
  esbuild: false,
  build: {
    // esnext: отключает esbuild-transpile на выходных чанках (современные браузеры)
    target: 'esnext',
    minify: 'terser',
    cssMinify: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom', 'zustand', 'lucide-react'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
  },
});
