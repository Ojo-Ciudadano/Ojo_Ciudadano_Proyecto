import type {
  ActualizarPerfilUsuarioData,
  UsuarioAutenticacionEntity,
  UsuarioConRolesEntity,
  UsuarioCredencialesEntity,
  UsuarioEntity,
  UsuarioPerfilEntity,
  UsuarioPublicEntity,
  UsuarioRolesEntity,
} from '../entities/usuario.entity';
import type { RolEntity } from '../entities/usuario.entity';
import type { Role } from '../roles/role.enum';

export interface UsuariosRepositoryTransaction {
  buscarPorIdConRoles(
    usuarioId: string,
  ): Promise<UsuarioRolesEntity | null>;
  buscarOCrearRol(nombre: string): Promise<RolEntity>;
  eliminarRoles(usuarioId: string): Promise<void>;
  asignarRol(usuarioId: string, rolId: string): Promise<void>;
}

export interface UsuariosRepository {
  buscarPorCorreo(email: string): Promise<UsuarioEntity | null>;
  buscarPorCorreoConRoles(
    email: string,
  ): Promise<UsuarioAutenticacionEntity | null>;
  crear(
    usuario: Pick<UsuarioEntity, 'nombre' | 'email' | 'passwordHash'> & {
      telefono?: string;
    },
  ): Promise<UsuarioEntity>;
  buscarPorIdConRoles(
    usuarioId: string,
  ): Promise<UsuarioConRolesEntity | null>;
  buscarCredencialesPorId(
    usuarioId: string,
  ): Promise<UsuarioCredencialesEntity | null>;
  listar(
    opciones: { skip: number; take: number; rol?: Role },
  ): Promise<{ usuarios: UsuarioPublicEntity[]; total: number }>;
  obtenerPerfil(usuarioId: string): Promise<UsuarioPerfilEntity | null>;
  actualizarPerfil(
    usuarioId: string,
    datos: ActualizarPerfilUsuarioData,
  ): Promise<UsuarioPerfilEntity | null>;
  actualizarPasswordHash(
    usuarioId: string,
    passwordHash: string,
  ): Promise<void>;
  obtenerClaveAvatar(usuarioId: string): Promise<string | null>;
  actualizarAvatar(
    usuarioId: string,
    claveAvatar: string | null,
  ): Promise<UsuarioPerfilEntity | null>;
  buscarOCrearRol(nombre: string): Promise<RolEntity>;
  asignarRol(usuarioId: string, rolId: string): Promise<void>;
  listarIdsDestinatariosNotificacion(
    excluirUsuarioId: string,
  ): Promise<string[]>;
  transaccion<T>(
    operacion: (repositorio: UsuariosRepositoryTransaction) => Promise<T>,
  ): Promise<T>;
}
