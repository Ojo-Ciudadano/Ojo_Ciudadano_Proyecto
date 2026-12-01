import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationProvider } from '../components/notifications/NotificationProvider'
import { Navbar } from '../components/layout/Navbar'
import { getVisibleNavigation, NAVIGATION_RULES, ROLES } from '../config/navigation'
import { AuthProvider } from '../contexts/AuthContext'
import { PerfilPage } from '../pages/perfil/PerfilPage'
import { UsuariosPage } from '../pages/usuarios/UsuariosPage'
import { apiClient, resetApiAuthStateForTests, startNewSession } from '../services/api'
import { usuariosService } from '../services/usuarios.service'

const adaptadorOriginal = apiClient.defaults.adapter
let contenedor: HTMLDivElement
let raiz: Root

function elemento<T extends HTMLElement>(selector: string): T {
  const nodo = contenedor.querySelector<T>(selector)
  if (!nodo) throw new Error(`No se encontró ${selector}`)
  return nodo
}

async function escribir(id: string, valor: string) {
  const campo = elemento<HTMLInputElement>(`#${id}`)
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (!setter) throw new Error(`No se puede escribir en #${id}`)
  await act(async () => {
    setter.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function enviarFormulario(indice: number) {
  const form = contenedor.querySelectorAll('form')[indice]
  if (!form) throw new Error(`No se encontró formulario ${indice}`)
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

beforeEach(() => {
  localStorage.clear()
  resetApiAuthStateForTests()
  contenedor = document.createElement('div')
  document.body.appendChild(contenedor)
  raiz = createRoot(contenedor)
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  contenedor.remove()
  vi.restoreAllMocks()
  localStorage.clear()
  resetApiAuthStateForTests()
  apiClient.defaults.adapter = adaptadorOriginal
})

describe('Navegación a /perfil y estabilidad de PerfilPage', () => {
  it('expone /perfil en la navegación principal para CIUDADANO y ADMIN', () => {
    const regla = NAVIGATION_RULES.find((item) => item.path === '/perfil')
    expect(regla).toBeDefined()
    expect(regla?.label).toBe('Mi perfil')
    expect([...(regla?.allowedRoles ?? [])].sort()).toEqual([ROLES.ADMIN, ROLES.CIUDADANO].sort())

    for (const rol of [ROLES.CIUDADANO, ROLES.ADMIN]) {
      const rutas = getVisibleNavigation([rol], 'main').map((item) => item.path)
      expect(rutas).toContain('/perfil')
    }
  })

  it('guarda el perfil sin desmontar la vista ni repetir GET /usuarios/me y actualiza Navbar', async () => {
    let llamadasGetPerfil = 0
    let llamadasPatchPerfil = 0
    const perfilInicial = {
      id: 'user-1',
      nombre: 'Ana Inicial',
      email: 'ana@uct.cl',
      telefono: '+56912345678',
      roles: ['CIUDADANO'],
    }
    const perfilActualizado = {
      ...perfilInicial,
      nombre: 'Ana Actualizada',
      telefono: '+56987654321',
    }

    apiClient.defaults.adapter = async (config) => {
      if (config.method === 'get' && config.url === '/usuarios/me') {
        llamadasGetPerfil += 1
        return { config, data: perfilInicial, headers: {}, status: 200, statusText: 'OK' }
      }
      if (config.method === 'patch' && config.url === '/usuarios/me') {
        llamadasPatchPerfil += 1
        return { config, data: perfilActualizado, headers: {}, status: 200, statusText: 'OK' }
      }
      throw new Error(`Petición inesperada: ${config.method} ${config.url}`)
    }

    startNewSession('token-perfil-valido')

    await act(async () => {
      raiz.render(
        <MemoryRouter
          initialEntries={['/perfil']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <AuthProvider>
            <NotificationProvider>
              <Navbar noLeidas={0} />
              <PerfilPage />
            </NotificationProvider>
          </AuthProvider>
        </MemoryRouter>,
      )
    })

    const enlaceUsuario = elemento<HTMLAnchorElement>('a.ws-user')
    expect(enlaceUsuario.getAttribute('href')).toBe('/perfil')
    expect(enlaceUsuario.textContent).toContain('Ana Inicial')

    const llamadasPrevias = llamadasGetPerfil

    // Escribir algo en el formulario de contraseña para comprobar que no se desmonta PerfilPage al guardar.
    await escribir('password-actual', 'ClaveEnEdicion1')
    await escribir('perfil-nombre', 'Ana Actualizada')
    await escribir('perfil-telefono', '+56987654321')
    await enviarFormulario(0)

    expect(llamadasPatchPerfil).toBe(1)
    expect(llamadasGetPerfil).toBe(llamadasPrevias)
    expect(localStorage.getItem('access_token')).toBe('token-perfil-valido')
    expect(elemento<HTMLInputElement>('#password-actual').value).toBe('ClaveEnEdicion1')
    expect(elemento<HTMLAnchorElement>('a.ws-user').textContent).toContain('Ana Actualizada')
  })

  it('reintenta cargar el perfil sin recargar la página completa y valida contraseña igual a la actual', async () => {
    let llamadasPassword = 0

    apiClient.defaults.adapter = async (config) => {
      if (config.method === 'get' && config.url === '/usuarios/me') {
        return {
          config,
          data: { id: 'user-1', nombre: 'Ana', email: 'ana@uct.cl', roles: ['CIUDADANO'] },
          headers: {},
          status: 200,
          statusText: 'OK',
        }
      }
      if (config.method === 'patch' && config.url === '/usuarios/me/password') {
        llamadasPassword += 1
        return { config, data: { message: 'ok' }, headers: {}, status: 200, statusText: 'OK' }
      }
      throw new Error(`Petición inesperada: ${config.method} ${config.url}`)
    }

    const obtenerSpy = vi
      .spyOn(usuariosService, 'obtenerMiPerfil')
      .mockRejectedValueOnce({ statusCode: 500, message: 'Error temporal del servidor' })
      .mockResolvedValueOnce({
        id: 'user-1',
        nombre: 'Ana Recuperada',
        email: 'ana@uct.cl',
        roles: ['CIUDADANO'],
      })

    startNewSession('token-reintento')

    await act(async () => {
      raiz.render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <NotificationProvider>
              <PerfilPage />
            </NotificationProvider>
          </AuthProvider>
        </MemoryRouter>,
      )
    })

    const botonReintentar = Array.from(contenedor.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Reintentar',
    )
    expect(botonReintentar).toBeDefined()

    await act(async () => {
      botonReintentar!.click()
    })

    expect(obtenerSpy).toHaveBeenCalledTimes(2)
    expect(elemento<HTMLInputElement>('#perfil-nombre').value).toBe('Ana Recuperada')

    await escribir('password-actual', 'MismaClave123')
    await escribir('password-nueva', 'MismaClave123')
    await escribir('password-confirmar', 'MismaClave123')
    await enviarFormulario(1)

    expect(llamadasPassword).toBe(0)
    expect(contenedor.textContent).toContain('La nueva contraseña debe ser distinta a la actual.')
  })

  it('cierra el modal de cambio de rol en UsuariosPage con Escape y devuelve foco al selector de la fila', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.method === 'get' && config.url === '/usuarios/me') {
        return {
          config,
          data: { id: 'admin-1', nombre: 'Admin', email: 'admin@uct.cl', roles: ['ADMIN'] },
          headers: {},
          status: 200,
          statusText: 'OK',
        }
      }
      if (config.method === 'get' && config.url === '/usuarios') {
        return {
          config,
          data: {
            data: [
              {
                id: 'ciudadano-1',
                nombre: 'Pedro Ciudadano',
                email: 'pedro@uct.cl',
                telefono: null,
                roles: ['CIUDADANO'],
                fechaRegistro: '2026-11-01T12:00:00.000Z',
              },
            ],
            meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
          },
          headers: {},
          status: 200,
          statusText: 'OK',
        }
      }
      throw new Error(`Petición inesperada: ${config.method} ${config.url}`)
    }

    startNewSession('token-admin')

    await act(async () => {
      raiz.render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <UsuariosPage />
          </AuthProvider>
        </MemoryRouter>,
      )
    })

    const selectRol = elemento<HTMLSelectElement>('select[aria-label="Nuevo rol de Pedro Ciudadano"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
    await act(async () => {
      setter?.call(selectRol, 'ADMIN')
      selectRol.dispatchEvent(new Event('change', { bubbles: true }))
    })

    const botonCambiar = Array.from(contenedor.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Cambiar',
    )!
    await act(async () => {
      botonCambiar.click()
    })

    const modal = elemento<HTMLDivElement>('[role="dialog"]')
    expect(document.activeElement?.textContent?.trim()).toBe('Cancelar')

    await act(async () => {
      modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(contenedor.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe(selectRol)
  })
})
