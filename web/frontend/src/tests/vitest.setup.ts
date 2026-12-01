/**
 * Activa el entorno de `act()` de React 18 para las pruebas que montan
 * componentes reales con `react-dom/client` bajo jsdom (#323).
 *
 * Se define sin `any` ni variables globales implícitas para mantener el
 * type-check estricto del proyecto.
 */
const entorno = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean
}

entorno.IS_REACT_ACT_ENVIRONMENT = true
