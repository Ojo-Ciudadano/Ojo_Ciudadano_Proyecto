import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Configuración mínima de Vitest para las pruebas del mapa web (#323).
 *
 * Solo incluye las pruebas que necesitan DOM real y el algoritmo real de
 * Leaflet MarkerCluster. El resto de la suite continúa con `node:test` mediante
 * `tsx`, tal como estaba definido en `package.json`.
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
    ],
    setupFiles: ['./src/tests/vitest.setup.ts'],
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
})
