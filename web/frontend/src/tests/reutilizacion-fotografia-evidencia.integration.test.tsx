import { act, StrictMode, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { AxiosAdapter, AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GaleriaEvidencias } from '../components/incidentes/GaleriaEvidencias'
import { AuthProvider, useAuth } from '../contexts/AuthContext'
import { useFotografiaEvidencia } from '../hooks/useFotografiaEvidencia'
import { apiClient, resetApiAuthStateForTests, startNewSession } from '../services/api'
import type { EvidenciaIncidente } from '../types/evidenciaIncidente'

const fotoA: EvidenciaIncidente = {
  id: 'foto-a',
  incidenteId: 'incidente-a',
  tipoMime: 'image/jpeg',
  tamanoArchivo: 100,
  fechaCreacion: '2026-11-05T12:00:00.000Z',
  url: '/evidencias/foto-a/archivo',
}
const fotoB: EvidenciaIncidente = {
  ...fotoA,
  id: 'foto-b',
  url: '/evidencias/foto-b/archivo',
}
const usuario = { id: 'usuario-a', nombre: 'Ciudadano', roles: ['CIUDADANO'] }
const errorDescarga = 'No se pudo cargar la fotografía. Puedes reintentar.'
const errorImagen = 'El navegador no pudo mostrar esta fotografía. Puedes reintentar.'

type Config = Parameters<AxiosAdapter>[0]
interface Solicitud {
  config: Config
  completar: () => void
  fallar: (status: number) => void
}

let contenedor: HTMLDivElement
let raiz: Root
let solicitudes: Solicitud[]
let inesperadas: string[]
let restaurarNavegador: (() => void)[]
const crearUrl = vi.fn<() => string>()
const revocarUrl = vi.fn<(url: string) => void>()
const adaptadorOriginal = apiClient.defaults.adapter

function sustituirMetodo(objeto: object, nombre: string, valor: unknown) {
  const original = Object.getOwnPropertyDescriptor(objeto, nombre)
  Object.defineProperty(objeto, nombre, { configurable: true, value: valor })
  restaurarNavegador.push(() => {
    if (original) Object.defineProperty(objeto, nombre, original)
    else Reflect.deleteProperty(objeto, nombre)
  })
}

function respuesta(config: Config, data: unknown, status = 200): AxiosResponse {
  return { config, data, status, statusText: String(status), headers: {} }
}

beforeEach(() => {
  localStorage.clear()
  resetApiAuthStateForTests()
  startNewSession('sesion-1')
  solicitudes = []
  inesperadas = []
  restaurarNavegador = []
  crearUrl.mockReset().mockImplementation(() => `blob:foto-${crearUrl.mock.calls.length}`)
  revocarUrl.mockReset()
  sustituirMetodo(URL, 'createObjectURL', crearUrl)
  sustituirMetodo(URL, 'revokeObjectURL', revocarUrl)
  // jsdom no implementa la apertura modal; se mantiene el diálogo real.
  sustituirMetodo(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
    this.open = true
  })
  sustituirMetodo(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
    this.open = false
  })

  apiClient.defaults.adapter = async (config) => {
    if (config.method === 'get' && config.url === '/usuarios/me') {
      return respuesta(config, usuario)
    }
    if (config.method === 'get' && config.responseType === 'blob' &&
        (config.url === fotoA.url || config.url === fotoB.url)) {
      // El doble permite completar incluso después de abortar.
      return new Promise<AxiosResponse>((resolver, rechazar) => {
        solicitudes.push({
          config,
          completar: () => resolver(respuesta(config, new Blob(['foto'], { type: 'image/jpeg' }))),
          fallar: (status) => rechazar({ config, response: respuesta(config, {}, status) }),
        })
      })
    }
    const peticion = `${config.method} ${config.url}`
    inesperadas.push(peticion)
    throw new Error(`Petición no simulada: ${peticion}`)
  }

  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  const urlsCreadas = crearUrl.mock.results.map(({ value }) => value)
  const urlsRevocadas = revocarUrl.mock.calls.map(([url]) => url)
  contenedor.remove()
  apiClient.defaults.adapter = adaptadorOriginal
  resetApiAuthStateForTests()
  localStorage.clear()
  for (const restaurar of restaurarNavegador.reverse()) restaurar()
  expect(inesperadas).toEqual([])
  expect(urlsRevocadas.sort()).toEqual(urlsCreadas.sort())
})

function Consumidor({ nombre, evidencia = fotoA }: {
  nombre: string
  evidencia?: EvidenciaIncidente
}) {
  const foto = useFotografiaEvidencia(evidencia)
  return (
    <section data-consumidor={nombre} aria-busy={foto.cargando}>
      {foto.url && <img src={foto.url} alt={nombre} onError={foto.informarErrorImagen} />}
      {foto.error && <p role="alert">{foto.error.mensaje}</p>}
      {foto.error?.permiteReintentar && <button onClick={foto.reintentar}>Reintentar</button>}
    </section>
  )
}

function CerrarSesion() {
  const { logout } = useAuth()
  return <button onClick={() => void logout()}>Cerrar sesión</button>
}

async function renderizar(contenido: ReactNode) {
  await act(async () => raiz.render(contenido))
}

function elemento<T extends HTMLElement>(selector: string): T {
  const encontrado = contenedor.querySelector<T>(selector)
  if (!encontrado) throw new Error(`No se encontró ${selector}`)
  return encontrado
}

function src(selector: string) {
  return elemento<HTMLImageElement>(selector).getAttribute('src')
}

function esperarPeticiones(...evidencias: EvidenciaIncidente[]) {
  expect(solicitudes.map(({ config }) => config.url)).toEqual(evidencias.map(({ url }) => url))
}

describe('Reutilización de fotografía autenticada (#422)', () => {
  it('comparte la descarga pendiente y conserva la URL hasta el último consumidor', async () => {
    const par = (mostrarSegundo: boolean) => (
      <AuthProvider>
        <Consumidor nombre="uno" />
        {mostrarSegundo && <Consumidor nombre="dos" />}
      </AuthProvider>
    )
    await renderizar(par(true))
    esperarPeticiones(fotoA)
    expect(crearUrl).not.toHaveBeenCalled()
    expect(contenedor.querySelectorAll('[aria-busy="true"]')).toHaveLength(2)
    await act(async () => solicitudes[0].completar())
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-1')

    await renderizar(par(false))
    expect(revocarUrl).not.toHaveBeenCalled()
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    esperarPeticiones(fotoA)
    await renderizar(null)
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
  })

  it('reutiliza en el visor real la foto descargada y la conserva al cerrar el diálogo', async () => {
    await renderizar(
      <AuthProvider>
        <GaleriaEvidencias incidenteId={fotoA.incidenteId} evidencias={[fotoA]} />
      </AuthProvider>,
    )
    esperarPeticiones(fotoA)
    await act(async () => solicitudes[0].completar())
    const miniatura = elemento<HTMLButtonElement>('button[aria-label="Ampliar fotografía 1 del incidente"]')
    expect(src('.evidencia-miniatura img')).toBe('blob:foto-1')

    await act(async () => miniatura.click())
    expect(src('dialog[open] img')).toBe('blob:foto-1')
    esperarPeticiones(fotoA)
    expect(crearUrl).toHaveBeenCalledTimes(1)

    const cerrar = elemento<HTMLButtonElement>('dialog button')
    expect(cerrar.textContent?.trim()).toBe('Cerrar')
    await act(async () => cerrar.click())
    expect(contenedor.querySelector('dialog')).toBeNull()
    expect(src('.evidencia-miniatura img')).toBe('blob:foto-1')
    expect(revocarUrl).not.toHaveBeenCalled()
    esperarPeticiones(fotoA)
    await renderizar(null)
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
  })

  it('mantiene descargas, URLs y liberaciones independientes para evidencias distintas', async () => {
    const par = (mostrarA: boolean) => (
      <AuthProvider>
        {mostrarA && <Consumidor nombre="uno" />}
        <Consumidor nombre="dos" evidencia={fotoB} />
      </AuthProvider>
    )
    await renderizar(par(true))
    esperarPeticiones(fotoA, fotoB)
    await act(async () => solicitudes[0].completar())
    await act(async () => solicitudes[1].completar())
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-2')
    expect(crearUrl).toHaveBeenCalledTimes(2)

    await renderizar(par(false))
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-2')
    esperarPeticiones(fotoA, fotoB)
  })

  it('cancela al último desmontaje y descarta la respuesta aunque se readquiera la misma evidencia', async () => {
    const vista = <AuthProvider><Consumidor nombre="uno" /></AuthProvider>
    await renderizar(vista)
    esperarPeticiones(fotoA)
    await renderizar(null)
    expect(solicitudes[0].config.signal?.aborted).toBe(true)
    expect(revocarUrl).not.toHaveBeenCalled()
    await renderizar(vista)
    esperarPeticiones(fotoA, fotoA)
    await act(async () => solicitudes[1].completar())
    await act(async () => solicitudes[0].completar())
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(revocarUrl).not.toHaveBeenCalled()
  })

  it('invalida de inmediato los recursos al cambiar de sesión con el mismo usuario', async () => {
    await renderizar(
      <AuthProvider>
        <Consumidor nombre="uno" />
        <Consumidor nombre="dos" evidencia={fotoB} />
      </AuthProvider>,
    )
    esperarPeticiones(fotoA, fotoB)
    await act(async () => solicitudes[0].completar())
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    await act(async () => {
      startNewSession('sesion-2')
      expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
      expect(solicitudes[1].config.signal?.aborted).toBe(true)
    })
    expect(contenedor.querySelectorAll('img')).toHaveLength(0)
    esperarPeticiones(fotoA, fotoB, fotoA, fotoB)
    expect(solicitudes.map(({ config }) => config.headers.get('Authorization'))).toEqual([
      'Bearer sesion-1', 'Bearer sesion-1', 'Bearer sesion-2', 'Bearer sesion-2',
    ])

    await act(async () => solicitudes[1].completar())
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(contenedor.querySelectorAll('img')).toHaveLength(0)
    await act(async () => solicitudes[2].completar())
    await act(async () => solicitudes[3].completar())
    expect(crearUrl).toHaveBeenCalledTimes(3)
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-2')
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-3')
  })

  it.each(['cierre', '401'])('libera las URLs y descarta pendientes tras %s de sesión', async (causa) => {
    await renderizar(
      <AuthProvider>
        <CerrarSesion />
        <Consumidor nombre="uno" />
        <Consumidor nombre="dos" evidencia={fotoB} />
        {causa === '401' && <Consumidor nombre="tres" evidencia={{
          ...fotoB,
          incidenteId: 'incidente-b',
        }} />}
      </AuthProvider>,
    )
    if (causa === '401') esperarPeticiones(fotoA, fotoB, fotoB)
    else esperarPeticiones(fotoA, fotoB)
    await act(async () => solicitudes[0].completar())
    await act(async () => {
      if (causa === '401') solicitudes[2].fallar(401)
      else elemento<HTMLButtonElement>('button').click()
    })
    expect(contenedor.querySelectorAll('img')).toHaveLength(0)
    expect(solicitudes[1].config.signal?.aborted).toBe(true)
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
    await act(async () => solicitudes[1].completar())
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(contenedor.querySelectorAll('img')).toHaveLength(0)
    expect(solicitudes).toHaveLength(causa === '401' ? 3 : 2)
  })

  it('comparte el error y deduplica dos reintentos simultáneos', async () => {
    await renderizar(
      <AuthProvider>
        <Consumidor nombre="uno" />
        <Consumidor nombre="dos" />
      </AuthProvider>,
    )
    esperarPeticiones(fotoA)
    await act(async () => solicitudes[0].fallar(500))
    expect(Array.from(contenedor.querySelectorAll('[role="alert"]'), (aviso) => aviso.textContent))
      .toEqual([errorDescarga, errorDescarga])
    expect(crearUrl).not.toHaveBeenCalled()

    const reintentos = contenedor.querySelectorAll('button')
    expect(reintentos).toHaveLength(2)
    await act(async () => {
      for (const boton of reintentos) boton.click()
    })
    esperarPeticiones(fotoA, fotoA)
    await act(async () => solicitudes[1].completar())
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-1')
    expect(revocarUrl).not.toHaveBeenCalled()
  })

  it('vuelve a descargar si se desmontaron todos los consumidores de una descarga fallida', async () => {
    const vista = <AuthProvider><Consumidor nombre="uno" /></AuthProvider>
    await renderizar(vista)
    await act(async () => solicitudes[0].fallar(403))
    expect(elemento('[role="alert"]').textContent).toBe('No tienes permisos para consultar esta fotografía.')
    expect(contenedor.querySelector('button')).toBeNull()
    await renderizar(null)
    expect(crearUrl).not.toHaveBeenCalled()
    expect(revocarUrl).not.toHaveBeenCalled()
    await renderizar(vista)
    esperarPeticiones(fotoA, fotoA)
    expect(contenedor.querySelector('[role="alert"]')).toBeNull()
    await act(async () => solicitudes[1].completar())
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(crearUrl).toHaveBeenCalledTimes(1)
  })

  it('aísla el error de renderizado y conserva la URL sana hasta que haya reemplazo', async () => {
    await renderizar(
      <AuthProvider>
        <Consumidor nombre="uno" />
        <Consumidor nombre="dos" />
      </AuthProvider>,
    )
    await act(async () => solicitudes[0].completar())
    await act(async () => {
      elemento('[data-consumidor="uno"] img').dispatchEvent(new Event('error'))
    })
    expect(elemento('[data-consumidor="uno"] [role="alert"]').textContent).toBe(errorImagen)
    expect(contenedor.querySelector('[data-consumidor="uno"] img')).toBeNull()
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-1')
    esperarPeticiones(fotoA)
    expect(revocarUrl).not.toHaveBeenCalled()

    await act(async () => elemento<HTMLButtonElement>('[data-consumidor="uno"] button').click())
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-1')
    expect(revocarUrl).not.toHaveBeenCalled()
    await act(async () => solicitudes[1].fallar(500))
    expect(elemento('[data-consumidor="uno"] [role="alert"]').textContent).toBe(errorDescarga)
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-1')
    expect(revocarUrl).not.toHaveBeenCalled()

    await act(async () => elemento<HTMLButtonElement>('[data-consumidor="uno"] button').click())
    esperarPeticiones(fotoA, fotoA, fotoA)
    await act(async () => solicitudes[2].completar())
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-2')
    expect(src('[data-consumidor="dos"] img')).toBe('blob:foto-2')
    expect(crearUrl).toHaveBeenCalledTimes(2)
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
  })

  it('en StrictMode conserva la solicitud pendiente y la URL readquirida en el mismo ciclo', async () => {
    const vista = (clave: string | null) => (
      <StrictMode>
        <AuthProvider>{clave && <Consumidor key={clave} nombre="uno" />}</AuthProvider>
      </StrictMode>
    )
    // Autenticar primero para que StrictMode repita los efectos del consumidor
    // cuando ya puede adquirir el recurso.
    await renderizar(vista(null))
    await renderizar(vista('primero'))
    esperarPeticiones(fotoA)
    expect(solicitudes[0].config.signal?.aborted).toBe(false)
    await act(async () => solicitudes[0].completar())
    await renderizar(vista('segundo'))
    esperarPeticiones(fotoA)
    expect(crearUrl).toHaveBeenCalledTimes(1)
    expect(src('[data-consumidor="uno"] img')).toBe('blob:foto-1')
    expect(revocarUrl).not.toHaveBeenCalled()

    await renderizar(null)
    expect(revocarUrl.mock.calls).toEqual([['blob:foto-1']])
  })
})
