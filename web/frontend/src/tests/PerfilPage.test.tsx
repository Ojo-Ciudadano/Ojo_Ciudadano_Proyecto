import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../components/notifications/NotificationProvider'
import { usuariosService } from '../services/usuarios.service'
import type { User } from '../types'
import { PerfilPage } from '../pages/perfil/PerfilPage'

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../components/notifications/NotificationProvider', () => ({
  useNotification: vi.fn(),
}))

const perfilBase = {
  id: 'usuario-a',
  nombre: 'Ana Pérez',
  email: 'a@ejemplo.cl',
  telefono: '+56 9 1234 5678',
  roles: ['CIUDADANO'],
} as User

let contenedor: HTMLDivElement
let raiz: Root
let syncUserProfileMock: ReturnType<typeof vi.fn>
let showNotificationMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  syncUserProfileMock = vi.fn()
  showNotificationMock = vi.fn()

  vi.mocked(useAuth).mockReturnValue({
    syncUserProfile: syncUserProfileMock,
  } as never)

  vi.mocked(useNotification).mockReturnValue({
    showNotification: showNotificationMock,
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

async function montar(elemento: ReactNode = <PerfilPage />) {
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

async function enviarFormulario(indice: number) {
  const formularios = contenedor.querySelectorAll('form')
  const formulario = formularios[indice]
  if (!formulario) throw new Error(`No se encontró el formulario ${indice}`)

  await act(async () => {
    formulario.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    )
  })
}

describe('PerfilPage - Issue #335', () => {
  it('muestra el nombre y teléfono actualizados al guardar y conserva el rol', async () => {
    vi.spyOn(usuariosService, 'obtenerMiPerfil').mockResolvedValue(perfilBase)

    const actualizar = vi.spyOn(
      usuariosService,
      'actualizarMiPerfil',
    ).mockResolvedValue({
      ...perfilBase,
      nombre: 'Ana Nueva',
      telefono: '+56 9 1111 2222',
    })

    await montar()

    await escribir('perfil-nombre', 'Ana Nueva')
    await escribir('perfil-telefono', '+56 9 1111 2222')
    await enviarFormulario(0)

    expect(actualizar).toHaveBeenCalledWith({
      nombre: 'Ana Nueva',
      telefono: '+56 9 1111 2222',
    })
    expect(syncUserProfileMock).toHaveBeenCalledWith({
      ...perfilBase,
      nombre: 'Ana Nueva',
      telefono: '+56 9 1111 2222',
    })
    expect(showNotificationMock).toHaveBeenCalledWith(
      'Tu perfil se actualizó correctamente.',
      'success',
    )
    expect(contenedor.querySelector('[role="alert"]')).toBeNull()
    expect(campo('perfil-nombre').value).toBe('Ana Nueva')
    expect(campo('perfil-telefono').value).toBe('+56 9 1111 2222')
    expect(campo('perfil-rol').value).toBe('Ciudadano')
  })

  it('cambia la contraseña con éxito y limpia los campos', async () => {
    vi.spyOn(usuariosService, 'obtenerMiPerfil').mockResolvedValue(perfilBase)

    const cambiar = vi.spyOn(
      usuariosService,
      'cambiarMiPassword',
    ).mockResolvedValue({
      message: 'Tu contraseña se cambió correctamente.',
    })

    await montar()

    await escribir('password-actual', 'ClaveActual1')
    await escribir('password-nueva', 'ClaveNueva1')
    await escribir('password-confirmar', 'ClaveNueva1')
    await enviarFormulario(1)

    expect(cambiar).toHaveBeenCalledWith({
      passwordActual: 'ClaveActual1',
      nuevaPassword: 'ClaveNueva1',
    })
    expect(campo('password-actual').value).toBe('')
    expect(campo('password-nueva').value).toBe('')
    expect(campo('password-confirmar').value).toBe('')
    expect(contenedor.querySelector('[role="alert"]')).toBeNull()
  })

  it('muestra el mensaje de error si la clave actual es incorrecta', async () => {
    vi.spyOn(usuariosService, 'obtenerMiPerfil').mockResolvedValue(perfilBase)

    vi.spyOn(
      usuariosService,
      'cambiarMiPassword',
    ).mockRejectedValue({
      statusCode: 400,
      message: 'La contraseña actual es incorrecta.',
    })

    await montar()

    await escribir('password-actual', 'ClaveErronea1')
    await escribir('password-nueva', 'ClaveNueva1')
    await escribir('password-confirmar', 'ClaveNueva1')
    await enviarFormulario(1)

    expect(
      Array.from(contenedor.querySelectorAll('[role="alert"]'))
        .some((alerta) =>
          alerta.textContent?.includes(
            'La contraseña actual es incorrecta.',
          ),
        ),
    ).toBe(true)
  })
})
