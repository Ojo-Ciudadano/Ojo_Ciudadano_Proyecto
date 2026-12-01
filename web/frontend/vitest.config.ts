import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Mantener la lista de Vitest sincronizada con run-legacy-tests.mjs.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        url: 'http://localhost/',
      },
    },
    include: [
      'src/tests/incident-map.test.ts',
      'src/tests/incident-map.integration.test.tsx',
      'src/tests/reutilizacion-fotografia-evidencia.integration.test.tsx',
    ],
    setupFiles: ['./src/tests/vitest.setup.ts'],
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
})
