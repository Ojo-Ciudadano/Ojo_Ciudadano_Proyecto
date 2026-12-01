import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/notifications/NotificationProvider'
import { authService } from '../services/auth.service'
import { RegisterPage } from '../pages/auth/RegisterPage'

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../components/notifications/NotificationProvider', () => ({
  useNotification: vi.fn(),
}))

let contenedor: HTMLDivElement
let raiz: Root

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: false,
    user: null,
  } as never)

  vi.mocked(useNotification).mockReturnValue({
    showNotification: vi.fn(),
  } as never)

  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  contenedor.remove()
  vi.restoreAllMocks()
})

async function montar(elemento: ReactNode = <RegisterPage />) {
  await act(async () => {
    raiz.render(<MemoryRouter>{elemento}</MemoryRouter>)
  })
  return contenedor
}

function campo(id: string) {
  const encontrado = contenedor.querySelector<HTMLInputElement>(`#${id}`)
  if (!encontrado) throw new Error(`No se encontró #${id}`)
  return encontrado
}

async function escribir(id: string, valor: string) {
  const input = campo(id)
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )!.set!

  await act(async () => {
    setter.call(input, valor)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function enviarFormulario() {
  const formulario = contenedor.querySelector('form')
  if (!formulario) throw new Error('No se encontró el formulario')

  await act(async () => {
    formulario.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  })
}

describe('RegisterPage - Issue #335', () => {
  it('rechaza un correo inválido y no llama a la API', async () => {
    const registro = vi.spyOn(authService, 'register').mockResolvedValue({} as never)

    await montar()

    await escribir('register-email', 'no-es-un-correo')
    await enviarFormulario()

    expect(contenedor.querySelector('#register-email-error')).not.toBeNull()
    expect(registro).not.toHaveBeenCalled()
  })

  it('rechaza contraseñas distintas', async () => {
    const registro = vi.spyOn(authService, 'register').mockResolvedValue({} as never)

    await montar()

    await escribir('register-password', '123456')
    await escribir('register-confirm-password', '654321')
    await enviarFormulario()

    expect(
      contenedor.querySelector('#register-confirm-password-error'),
    ).not.toBeNull()
    expect(registro).not.toHaveBeenCalled()
  })

  it('acepta dejar el teléfono vacío y no lo envía', async () => {
    const registro = vi.spyOn(authService, 'register').mockRejectedValue(
      new Error('Error simulado para detener el flujo de registro'),
    )

    await montar()

    await escribir('register-nombre', 'Ana')
    await escribir('register-email', 'ana@example.com')
    await escribir('register-password', '123456')
    await escribir('register-confirm-password', '123456')
    await enviarFormulario()

    const errores = Array.from(
      contenedor.querySelectorAll('[id$="-error"]'),
    )
      .map((elemento) => `${elemento.id}: ${elemento.textContent}`)
      .join(' | ')

    expect(
      registro,
      `La API no fue llamada. Errores encontrados: ${errores || 'No se encontraron mensajes de error en el DOM'}`,
    ).toHaveBeenCalledTimes(1)

    expect(registro).toHaveBeenCalledWith({
      nombre: 'Ana',
      email: 'ana@example.com',
      password: '123456',
    })

    expect(
      contenedor.querySelector('#register-telefono-error'),
    ).toBeNull()
  })
})
