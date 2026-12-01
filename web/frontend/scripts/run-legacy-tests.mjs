
/**
 * Descubre y ejecuta las pruebas legacy del frontend con node:test vía tsx.
 *
 * Motivo (#323, Corrección bajo-1): el script anterior enumeraba archivos de
 * forma manual, lo que podía dejar fuera pruebas nuevas agregadas por otros
 * integrantes. Este script descubre automáticamente los archivos de prueba bajo
 * src/tests, excluye las suites ejecutadas por Vitest y conserva el mismo
 * tsconfig y runner legacy.
 *
 * Exclusiones Vitest: se mantienen sincronizadas con vitest.config.ts.
 */
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const frontendRoot = path.resolve(__dirname, '..')
const testsRoot = path.join(frontendRoot, 'src', 'tests')

// Suites ejecutadas por Vitest (no deben correr con node:test).
const EXCLUSIONES_VITEST = new Set([
  'incident-map.test.ts',
  'incident-map.integration.test.tsx',
  'nuevo-incidente-ubicacion.integration.test.tsx',
  'ubicacion-manual.test.ts',
  'galeria-evidencias.test.tsx',
  'reutilizacion-fotografia-evidencia.integration.test.tsx',
  'login-etiquetas.integration.test.tsx',
  'PerfilPage.test.tsx',
  'RegisterPage.test.tsx',
  'perfil-navegacion-estabilidad.integration.test.tsx',
])

/** Recorre recursivamente un directorio y devuelve rutas absolutas. */
function listarArchivos(dir) {
  const entradas = readdirSync(dir, { withFileTypes: true })
  const archivos = []
  for (const entrada of entradas) {
    const rutaCompleta = path.join(dir, entrada.name)
    if (entrada.isDirectory()) {
      archivos.push(...listarArchivos(rutaCompleta))
    } else if (entrada.isFile()) {
      archivos.push(rutaCompleta)
    }
  }
  return archivos
}

const esPruebaLegacy = (archivo) => {
  const base = path.basename(archivo)
  if (EXCLUSIONES_VITEST.has(base)) return false
  return /\.test\.(ts|tsx)$/.test(base)
}

const archivos = listarArchivos(testsRoot)
  .filter(esPruebaLegacy)
  .map((archivo) => path.relative(frontendRoot, archivo).split(path.sep).join('/'))
  .sort((a, b) => a.localeCompare(b))

if (archivos.length === 0) {
  console.error('No se encontraron pruebas legacy en src/tests.')
  process.exit(1)
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const args = [
  '--no-install',
  'tsx',
  '--tsconfig',
  'tsconfig.app.json',
  '--test',
  ...archivos,
]

const resultado = spawnSync(npx, args, {
  cwd: frontendRoot,
  stdio: 'inherit',
  // En Windows, .cmd requiere shell para evitar EINVAL con spawnSync.
  shell: process.platform === 'win32',
})

if (resultado.error) {
  console.error(resultado.error)
  process.exit(1)
}

process.exit(resultado.status ?? 1)
