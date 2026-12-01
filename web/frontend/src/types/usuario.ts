
export interface UsuarioListado {
  id: string
  nombre: string
  email: string
  telefono: string | null
  fechaRegistro: string
  roles: string[]
}

export interface UsuariosPaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface UsuariosListadoResponse {
  data: UsuarioListado[]
  meta: UsuariosPaginationMeta
}

// Issue #148: roles permitidos por el backend
export type RolUsuario = 'ADMIN' | 'CIUDADANO'

// Datos enviados al endpoint PATCH
export interface ActualizarRolUsuarioRequest {
  rol: RolUsuario
}

// Respuesta del backend después del cambio
export interface ActualizarRolUsuarioResponse {
  id: string
  roles: RolUsuario[]
}

// Issue #326: edición del perfil autenticado
export interface ActualizarMiPerfilRequest {
  nombre: string
  telefono: string | null
}

// Issue #326: cambio de contraseña
export interface CambiarMiPasswordRequest {
  passwordActual: string
  nuevaPassword: string
}

export interface CambiarMiPasswordResponse {
  message: string
}
