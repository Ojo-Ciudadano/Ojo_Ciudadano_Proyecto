import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NotificationProvider } from '../components/notifications/NotificationProvider'
import { AuthProvider } from '../contexts/AuthContext'
import { LoginPage } from '../pages/auth/LoginPage'
import { apiClient, resetApiAuthStateForTests } from '../services/api'

const credenciales = { email: 'ciudadana@example.test', password: 'clave-simulada' }
const rechazo = 'El acceso simulado fue rechazado.'
const adaptadorOriginal = apiClient.defaults.adapter
let contenedor: HTMLDivElement
let raiz: Root
let solicitudes: string[]
let payloads: unknown[]
let rechazarLogin: boolean

beforeEach(() => {
  localStorage.clear()
  resetApiAuthStateForTests()
  solicitudes = []
  payloads = []
  rechazarLogin = false
  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)

  apiClient.defaults.adapter = async (config) => {
    const ruta = `${config.method} ${config.url}`
    solicitudes.push(ruta)
    const respuesta = { config, status: 200, statusText: 'OK', headers: {} }
    if (ruta === 'post /auth/login') {
      payloads.push(JSON.parse(config.data))
      if (rechazarLogin) {
        throw {
          config,
          response: { ...respuesta, status: 401, data: { message: rechazo } },
        }
      }
      return { ...respuesta, data: { access_token: 'sesion-simulada' } }
    }
    if (ruta === 'get /usuarios/me') {
      expect(config.headers.get('Authorization')).toBe('Bearer sesion-simulada')
      return {
        ...respuesta,
        data: { id: 'cuenta-1', email: credenciales.email, roles: ['CIUDADANO'] },
      }
    }
    throw new Error(`Solicitud no simulada: ${ruta}`)
  }
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  contenedor.remove()
  apiClient.defaults.adapter = adaptadorOriginal
  resetApiAuthStateForTests()
  localStorage.clear()
})

async function montar(login: ReactNode = <LoginPage />) {
  await act(async () => {
    raiz.render(
      <MemoryRouter initialEntries={['/login']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <NotificationProvider>
            <Routes>
              <Route path="/login" element={login} />
              <Route path="/" element={<h1>Inicio ciudadano</h1>} />
            </Routes>
          </NotificationProvider>
        </AuthProvider>
      </MemoryRouter>,
    )
  })
}

function elemento<T extends HTMLElement>(selector: string) {
  const encontrado = contenedor.querySelector<T>(selector)
  if (!encontrado) throw new Error(`No se encontró ${selector}`)
  return encontrado
}

async function escribir(tipo: 'email' | 'password', valor: string) {
  const campo = elemento<HTMLInputElement>(`input[type="${tipo}"]`)
  // Usar el setter nativo para que React detecte el cambio del control.
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function enviar() {
  await act(async () => elemento<HTMLButtonElement>('button[type="submit"]').click())
}

describe('Etiquetas del Login web (#429)', () => {
  it('asocia Correo y Contraseña a sus controles con IDs únicos incluso entre instancias', async () => {
    await montar(<><LoginPage /><LoginPage /></>)
    const formularios = Array.from(contenedor.querySelectorAll('form'))
    expect(formularios).toHaveLength(2)
    const ids: string[] = []

    for (const formulario of formularios) {
      const etiquetas = Array.from(formulario.querySelectorAll('label'))
      const campos = Array.from(formulario.querySelectorAll('input'))
      expect(etiquetas.map((etiqueta) => etiqueta.textContent)).toEqual(['Correo', 'Contraseña'])
      expect(campos.map((campo) => campo.type)).toEqual(['email', 'password'])
      expect(campos.map((campo) => campo.getAttribute('aria-label'))).toEqual(['Correo', 'Contraseña'])
      for (const [indice, campo] of campos.entries()) {
        const etiqueta = etiquetas[indice]
        expect(campo.id).not.toBe('')
        expect(etiqueta.htmlFor).toBe(campo.id)
        expect(etiqueta.control).toBe(campo)
        expect(Array.from(campo.labels ?? [])).toEqual([etiqueta])
        expect(campo.required).toBe(true)
        ids.push(campo.id)
      }
    }

    expect(new Set(ids).size).toBe(4)
    expect(solicitudes).toEqual([])
  })

  it('bloquea el envío con campos vacíos o correo mal formado', async () => {
    await montar()
    const correo = elemento<HTMLInputElement>('input[type="email"]')
    const contrasena = elemento<HTMLInputElement>('input[type="password"]')
    expect(correo.validity.valueMissing).toBe(true)
    expect(contrasena.validity.valueMissing).toBe(true)
    await enviar()

    await escribir('email', credenciales.email)
    expect(contrasena.validity.valueMissing).toBe(true)
    await enviar()

    await escribir('email', 'correo-invalido')
    await escribir('password', credenciales.password)
    expect(correo.validity.typeMismatch).toBe(true)
    await enviar()
    expect(solicitudes).toEqual([])
  })

  it('muestra el mensaje de error devuelto por un rechazo del acceso', async () => {
    rechazarLogin = true
    await montar()
    await escribir('email', credenciales.email)
    await escribir('password', credenciales.password)
    await enviar()

    expect(elemento('form [role="alert"]').textContent).toBe(rechazo)
    expect(solicitudes).toEqual(['post /auth/login'])
    expect(payloads).toEqual([credenciales])
    expect(contenedor.querySelector('h1')).toBeNull()
  })

  it('envía las credenciales y redirige al inicio con el perfil simulado', async () => {
    await montar()
    await escribir('email', credenciales.email)
    await escribir('password', credenciales.password)
    await enviar()

    expect(solicitudes).toEqual(['post /auth/login', 'get /usuarios/me'])
    expect(payloads).toEqual([credenciales])
    expect(elemento('h1').textContent).toBe('Inicio ciudadano')
    expect(contenedor.querySelector('form')).toBeNull()
  })
})
