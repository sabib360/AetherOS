import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@aetheros/shared': path.resolve(__dirname, '../shared/dist/index.js'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    exclude: [
      'build/**',
      'node_modules/**',
      'dist/**',
      'dist-packaged/**',
      'release/**',
      'electron/**/*.test.cjs',
      'scripts/**/*.test.cjs'
    ],
  },
})
