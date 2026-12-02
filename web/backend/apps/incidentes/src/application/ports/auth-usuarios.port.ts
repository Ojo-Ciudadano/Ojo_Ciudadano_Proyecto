export const AUTH_USUARIOS_PORT = Symbol('AUTH_USUARIOS_PORT');

export interface UsuarioConRoles {
  id: string;
  nombre: string;
  email: string;
  telefono?: string | null;
  roles: string[];
}

export interface AuthUsuariosPort {
  obtenerUsuarioConRoles(
    usuarioId: string,
    authHeader?: string,
  ): Promise<UsuarioConRoles>;
  listarIdsDestinatariosNotificacion(
    excluirUsuarioId: string,
  ): Promise<string[]>;
}
