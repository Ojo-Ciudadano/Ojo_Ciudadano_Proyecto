import { registerHooks } from 'node:module'

let registrado = false

export function ignorarCss() {
  if (registrado) return
  registrado = true

  registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('.css')) {
        return {
          format: 'commonjs',
          shortCircuit: true,
          source: 'module.exports = {}',
        }
      }

      return nextLoad(url, context)
    },
  })
}