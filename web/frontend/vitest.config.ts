
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Configuración de Vitest para mapa web (#323), ubicación (#341),
 * evidencias (#341 y #422) y perfil/registro (#335).
 *
 * Mantener `include` sincronizado con las exclusiones de run-legacy-tests.mjs.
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
      'src/tests/nuevo-incidente-ubicacion.integration.test.tsx',
      'src/tests/ubicacion-manual.test.ts',
      'src/tests/galeria-evidencias.test.tsx',
      'src/tests/reutilizacion-fotografia-evidencia.integration.test.tsx',
      'src/tests/login-etiquetas.integration.test.tsx',
      'src/tests/PerfilPage.test.tsx',
      'src/tests/RegisterPage.test.tsx',
      'src/tests/perfil-navegacion-estabilidad.integration.test.tsx',
    ],
    setupFiles: ['./src/tests/vitest.setup.ts'],
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
})
