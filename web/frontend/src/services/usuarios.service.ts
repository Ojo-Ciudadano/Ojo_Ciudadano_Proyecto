
import { apiClient } from './api'
import type {
  UsuariosListadoResponse,
  RolUsuario,
  ActualizarRolUsuarioRequest,
  ActualizarRolUsuarioResponse,
  ActualizarMiPerfilRequest,
  CambiarMiPasswordRequest,
  CambiarMiPasswordResponse,
} from '../types/usuario'
import type { User } from '../types'

// Issue #147: listado paginado de usuarios
// Issue #147 y #345: listado paginado y filtrado de usuarios
export async function obtenerUsuarios(
  page: number = 1,
  limit: number = 10,
  signal?: AbortSignal,
  rol?: RolUsuario,
): Promise<UsuariosListadoResponse> {
  const response = await apiClient.get<UsuariosListadoResponse>(
    '/usuarios',
    {
      params: {
        page,
        limit,
        ...(rol ? { rol } : {}),
      },
      signal,
    },
  )

  const resultado = response.data

  if (
    !resultado ||
    !Array.isArray(resultado.data) ||
    !resultado.meta ||
    !Number.isInteger(resultado.meta.page) ||
    !Number.isInteger(resultado.meta.limit) ||
    !Number.isInteger(resultado.meta.total) ||
    !Number.isInteger(resultado.meta.totalPages)
  ) {
    throw new Error(
      'El servidor devolvió una respuesta de usuarios inválida.',
    )
  }

  return resultado
}

// Issue #135: candidatos para asignar responsables
export interface CandidatoResponsable {
  id: string
  nombre: string
  email: string
  roles: string[]
}

export interface PaginaCandidatos {
  data: CandidatoResponsable[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export async function obtenerCandidatosResponsables(
  pagina: number,
  signal?: AbortSignal,
): Promise<PaginaCandidatos> {
  const response = await apiClient.get<PaginaCandidatos>(
    '/usuarios',
    {
      signal,
      params: {
        rol: 'ADMIN',
        page: pagina,
        limit: 10,
      },
    },
  )

  const resultado = response.data

  if (
    !resultado ||
    !Array.isArray(resultado.data) ||
    !resultado.meta ||
    !Number.isInteger(resultado.meta.page) ||
    resultado.meta.page !== pagina ||
    !Number.isInteger(resultado.meta.limit) ||
    resultado.meta.limit <= 0 ||
    !Number.isInteger(resultado.meta.total) ||
    resultado.meta.total < 0 ||
    !Number.isInteger(resultado.meta.totalPages) ||
    resultado.meta.totalPages < 0
  ) {
    throw new Error(
      'El servidor devolvió una lista de responsables inválida.',
    )
  }

  const candidatosValidos = resultado.data.every(
    (usuario) =>
      usuario !== null &&
      typeof usuario === 'object' &&
      typeof usuario.id === 'string' &&
      usuario.id.trim().length > 0 &&
      typeof usuario.nombre === 'string' &&
      typeof usuario.email === 'string' &&
      Array.isArray(usuario.roles) &&
      usuario.roles.includes('ADMIN'),
  )

  if (!candidatosValidos) {
    throw new Error(
      'El servidor devolvió candidatos sin los datos o el rol requeridos.',
    )
  }

  return resultado
}

// Issue #148: actualizar el rol de un usuario
export async function actualizarRolUsuario(
  usuarioId: string,
  nuevoRol: RolUsuario,
): Promise<ActualizarRolUsuarioResponse> {
  const datos: ActualizarRolUsuarioRequest = {
    rol: nuevoRol,
  }

  const response = await apiClient.patch<ActualizarRolUsuarioResponse>(
    `/usuarios/${encodeURIComponent(usuarioId)}/rol`,
    datos,
  )

  const resultado = response.data

  // Validar que el backend confirmó el cambio solicitado
  if (
    !resultado ||
    resultado.id !== usuarioId ||
    !Array.isArray(resultado.roles) ||
    resultado.roles.length !== 1 ||
    resultado.roles[0] !== nuevoRol
  ) {
    throw new Error(
      'El servidor no confirmó correctamente el cambio de rol.',
    )
  }

  return resultado
}

// Issue #326: consultar el perfil de la cuenta autenticada
export async function obtenerMiPerfil(): Promise<User> {
  const { data } = await apiClient.get<User>('/usuarios/me')
  return data
}

// Issue #326: actualizar nombre y teléfono
export async function actualizarMiPerfil(
  payload: ActualizarMiPerfilRequest,
): Promise<User> {
  const { data } = await apiClient.patch<User>(
    '/usuarios/me',
    payload,
  )
  return data
}

// Issue #326: cambiar contraseña validando la contraseña actual
export async function cambiarMiPassword(
  payload: CambiarMiPasswordRequest,
): Promise<CambiarMiPasswordResponse> {
  const { data } = await apiClient.patch<CambiarMiPasswordResponse>(
    '/usuarios/me/password',
    payload,
  )
  return data
}

// Mantiene el acceso mediante objeto utilizado por PerfilPage.
export const usuariosService = {
  obtenerUsuarios,
  obtenerCandidatosResponsables,
  actualizarRolUsuario,
  obtenerMiPerfil,
  actualizarMiPerfil,
  cambiarMiPassword,
}
