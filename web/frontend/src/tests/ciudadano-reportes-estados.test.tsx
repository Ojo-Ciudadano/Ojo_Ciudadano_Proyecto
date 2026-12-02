import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { after, afterEach, beforeEach, it, mock } from 'node:test'
import { MemoryRouter } from 'react-router-dom'
import TestRenderer, { act } from 'react-test-renderer'
import { AuthProvider } from '../contexts/AuthContext'
import { apiClient, startNewSession } from '../services/api'
import type { Incidente } from '../types/incidente'

const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom') as {
  JSDOM: new (html: string, options: { url: string }) => { window: Window }
}
const { window } = new JSDOM('', { url: 'http://localhost/' })
const entorno = {
  window,
  document: window.document,
  navigator: window.navigator,
  localStorage: window.localStorage,
}
const originales = Object.entries(entorno).map(([nombre, value]) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, nombre)
  Object.defineProperty(globalThis, nombre, { configurable: true, value })
  return [nombre, descriptor] as const
})
originales.push(['L', Object.getOwnPropertyDescriptor(globalThis, 'L')])
Object.defineProperty(globalThis, 'L', { configurable: true, value: require('leaflet') })

const cssHooks = registerHooks({
  load(url, context, nextLoad) {
    return url.endsWith('.css')
      ? { format: 'module', source: 'export default {}', shortCircuit: true }
      : nextLoad(url, context)
  },
})
const { HomePage } = await import('../pages/home/HomePage')
const { IncidentesPage } = await import('../pages/incidentes/IncidentesPage')
cssHooks.deregister()

const USUARIO = 'ciudadano-343'
const incidente: Incidente = {
  id: 'folio/343',
  titulo: 'Luminaria apagada',
  usuarioReportaId: USUARIO,
  categoria: { id: 'alumbrado', nombre: 'Alumbrado' },
  estado: { id: 'nuevo', nombre: 'Nuevo', orden: 1 },
  nivelPrioridad: 3,
}
type Consulta = Record<string, string>
let renderer: TestRenderer.ReactTestRenderer | undefined
let consultas: Consulta[]

beforeEach(() => {
  consultas = []
  startNewSession('sesion-simulada')
})

afterEach(async () => {
  await act(async () => renderer?.unmount())
  renderer = undefined
  mock.restoreAll()
})

after(() => {
  window.close()
  for (const [nombre, descriptor] of originales) {
    if (descriptor) Object.defineProperty(globalThis, nombre, descriptor)
    else Reflect.deleteProperty(globalThis, nombre)
  }
})

async function montar(
  responder: (consulta: Consulta) => Incidente[] | Promise<Incidente[]>,
  pagina = <HomePage />,
) {
  mock.method(apiClient, 'get', async (ruta: string, config?: { params?: Consulta }) => {
    if (ruta === '/usuarios/me') {
      return { data: { id: USUARIO, nombre: 'Ciudadano', roles: ['CIUDADANO'] } }
    }
    if (ruta.startsWith('/incidentes/') && ruta !== '/incidentes') {
      return { data: { ...incidente, id: decodeURIComponent(ruta.split('/')[2]), estadoId: 'nuevo', evidencias: [] } }
    }

    assert.equal(ruta, '/incidentes')
    const params = config?.params ?? {}
    consultas.push(params)
    return { data: await responder(params) }
  })

  await act(async () => {
    renderer = TestRenderer.create(
      <AuthProvider>
        <MemoryRouter>{pagina}</MemoryRouter>
      </AuthProvider>,
    )
  })
}

function raiz() {
  assert.ok(renderer)
  return renderer.root
}

function estado(tipo: 'loading' | 'empty' | 'error') {
  return raiz().findByProps({ 'data-estado-vista': tipo })
}

async function pulsar(nombre: string) {
  const boton = raiz().findAllByType('button').find((nodo) => nodo.children.includes(nombre))
  assert.ok(boton, `No existe el botón: ${nombre}`)
  await act(async () => boton.props.onClick())
}

async function elegirCiudad(ciudad: string) {
  const campo = raiz().findByProps({ 'data-testid': 'incident-filter-bar-ciudad' })
  await act(async () => campo.props.onChange({ target: { value: ciudad } }))
}

it('distingue Todos vacío y Mis reportes vacío con consulta restringida', async () => {
  await montar(() => [])
  assert.deepEqual(estado('empty').findByType('h2').children, ['No hay incidentes disponibles'])

  await pulsar('Mis reportes')

  assert.deepEqual(estado('empty').findByType('h2').children, ['Aún no tienes reportes'])
  assert.deepEqual(consultas[consultas.length - 1], { usuarioReportaId: USUARIO })
})

it('prioriza título, estado, prioridad y detalle en Todos; admite prioridad ausente', async () => {
  await montar(() => [
    incidente,
    { ...incidente, id: 'sin-prioridad', titulo: 'Bache en la calzada', nivelPrioridad: null },
  ])
  const [primero, segundo] = raiz().findAllByType('article')

  assert.deepEqual(primero.findByType('h2').children, [incidente.titulo])
  assert.ok(primero.findByProps({ 'data-estado-variante': 'nuevo' }).children.includes('Nuevo'))
  assert.ok(primero.findByProps({ 'data-prioridad-variante': 'media' }).children.includes('Nivel 3'))
  const detalle = primero.findAllByType('a').find((enlace) =>
    enlace.props['aria-label'] === `Ver detalle de ${incidente.titulo}`,
  )
  assert.equal(detalle?.props.href, '/incidentes/folio%2F343')
  assert.equal(segundo.findAllByType('span').some((nodo) => nodo.children.includes('Sin prioridad')), true)
})

it('distingue filtros sin coincidencias y limpia desde la barra sin salir de Mis reportes', async () => {
  await montar((params) => params.ciudad ? [] : [incidente])
  await pulsar('Mis reportes')
  await elegirCiudad('Temuco')

  assert.deepEqual(estado('empty').findByType('h2').children, [
    'No se encontraron coincidencias con los filtros aplicados',
  ])
  assert.deepEqual(consultas[consultas.length - 1], { ciudad: 'Temuco', usuarioReportaId: USUARIO })

  const limpiar = raiz().findByProps({ 'data-testid': 'incident-filter-bar-clear' })
  assert.equal(limpiar.props.disabled, false)
  await act(async () => limpiar.props.onClick())

  assert.equal(raiz().findAllByType('button').find((nodo) => nodo.children.includes('Mis reportes'))
    ?.props['aria-pressed'], true)
  assert.deepEqual(consultas[consultas.length - 1], { usuarioReportaId: USUARIO })
  assert.equal(raiz().findAllByType('article').length, 1)
})

it('distingue una búsqueda sin coincidencias y explica cómo borrarla', async () => {
  await montar(() => [incidente])
  const consultasIniciales = consultas.length
  const campo = raiz().findByProps({ id: 'inicio-ciudadano-busqueda' })
  await act(async () => campo.props.onChange({ target: { value: 'no coincide' } }))

  assert.deepEqual(estado('empty').findByType('h2').children, [
    'No se encontraron coincidencias con tu búsqueda',
  ])
  assert.match(estado('empty').findByType('p').children.join(''), /Borra o cambia el texto/)
  assert.equal(raiz().findByProps({ 'data-testid': 'incident-filter-bar-clear' }).props.disabled, true)
  assert.equal(consultas.length, consultasIniciales)
})

it('muestra carga, distingue un HTTP 503 de un vacío y recupera el listado al reintentar', async () => {
  let rechazar!: (error: unknown) => void
  const pendiente = new Promise<Incidente[]>((_, reject) => { rechazar = reject })
  let intentos = 0
  await montar(() => ++intentos === 1 ? pendiente : [incidente])

  assert.equal(estado('loading').props.role, 'status')
  await act(async () => rechazar({ statusCode: 503 }))

  assert.equal(estado('error').props.role, 'alert')
  assert.equal(raiz().findAllByProps({ 'data-estado-vista': 'empty' }).length, 0)
  await pulsar('Reintentar')
  assert.equal(intentos, 2)
  assert.equal(raiz().findAllByProps({ 'data-estado-vista': 'error' }).length, 0)
  assert.equal(raiz().findAllByType('article').length, 1)
})

it('conserva en el listado administrativo el folio, el detalle y los encabezados asociados', async () => {
  await montar(() => [incidente], <IncidentesPage />)
  const tabla = raiz().findByType('table')
  const cabecera = tabla.findByProps({ role: 'rowheader' })
  const prioridad = tabla.findAllByType('td').find((celda) =>
    celda.props.className.includes('incidente-celda--prioridad'),
  )

  assert.equal(cabecera.findByProps({ className: 'incidente-titulo' }).children[0], incidente.titulo)
  assert.deepEqual(cabecera.findByProps({ className: 'incidente-folio' }).children, ['Folio: ', incidente.id])
  assert.ok(prioridad)
  const [columnaId, filaId] = prioridad.props.headers.split(' ')
  assert.equal(tabla.findByProps({ id: columnaId }).children[0], 'Prioridad')
  assert.equal(filaId, cabecera.props.id)
  assert.equal(tabla.findByType('a').props.href, '/incidentes/folio%2F343')
})
