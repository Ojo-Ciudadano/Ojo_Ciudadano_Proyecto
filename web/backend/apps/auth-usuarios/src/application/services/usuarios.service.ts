import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { USUARIOS_REPOSITORY } from '../ports/usuarios.repository.port';
import type {
  UsuarioAutenticacionEntity,
  UsuarioEntity,
} from '../../domain/entities/usuario.entity';
import type { UsuariosRepository } from '../../domain/repositories/usuarios.repository';
import { ListarUsuariosDto } from '../dto/listar-usuarios.dto';
import { Role } from '../../domain/roles/role.enum';

interface CrearUsuarioConHash {
  nombre: string;
  email: string;
  passwordHash: string;
  telefono?: string;
}

const ROL_POR_DEFECTO = Role.CIUDADANO;

@Injectable()
export class UsuariosService {
  constructor(
    @Inject(USUARIOS_REPOSITORY)
    private readonly usuariosRepository: UsuariosRepository,
  ) {}

  // Buscar un usuario por su correo electrónico
  findByEmail(email: string): Promise<UsuarioEntity | null> {
    return this.usuariosRepository.buscarPorCorreo(email);
  }

  findByEmailConRoles(
    email: string,
  ): Promise<UsuarioAutenticacionEntity | null> {
    return this.usuariosRepository.buscarPorCorreoConRoles(email);
  }

  // Crear un usuario y asignarle el rol CIUDADANO
  async create(datos: CrearUsuarioConHash): Promise<UsuarioEntity> {
    const usuario = await this.usuariosRepository.crear(datos);
    const rol = await this.usuariosRepository.buscarOCrearRol(
      ROL_POR_DEFECTO,
    );
    await this.usuariosRepository.asignarRol(usuario.id, rol.id);

    return usuario;
  }

  // Obtener usuario por ID con sus roles vigentes (uso interno para validación entre microservicios)
  async obtenerUsuarioPorIdConRoles(usuarioId: string) {
    const usuario =
      await this.usuariosRepository.buscarPorIdConRoles(usuarioId);

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      telefono: usuario.telefono,
      roles: usuario.roles.map((relacion) => relacion.rol.nombre),
    };
  }

  // Listar usuarios con paginación y filtro opcional por rol (Issue #121)
  async listarUsuarios(filtros: ListarUsuariosDto) {
    const page = filtros.page ?? 1;
    const limit = filtros.limit ?? 10;

    const skip = (page - 1) * limit;

    const { usuarios, total } = await this.usuariosRepository.listar({
      skip,
      take: limit,
      rol: filtros.rol,
    });

    return {
      data: usuarios,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // Obtener el perfil del usuario autenticado (Issue #118)
  async obtenerMiPerfil(usuarioId: string) {
    const usuario = await this.usuariosRepository.obtenerPerfil(usuarioId);

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    return usuario;
  }

  // Cambiar el rol de un usuario (Issue #122)
  async actualizarRolUsuario(
    usuarioId: string,
    nuevoRol: Role,
    administradorId: string,
  ) {
    return this.usuariosRepository.transaccion(async (repositorio) => {
      const usuario = await repositorio.buscarPorIdConRoles(usuarioId);

      if (!usuario) {
        throw new NotFoundException('Usuario no encontrado.');
      }

      const rolesActuales = usuario.roles.map(
        (relacion) => relacion.rol.nombre,
      );

      // Impedir que un administrador se quite su propio rol ADMIN
      if (
        usuarioId === administradorId &&
        nuevoRol === Role.CIUDADANO &&
        rolesActuales.includes(Role.ADMIN)
      ) {
        throw new ForbiddenException(
          'No puedes quitarte tu propio rol de administrador.',
        );
      }

      // Si ya tiene exactamente el rol solicitado, no modificar nada
      if (
        rolesActuales.length === 1 &&
        rolesActuales[0] === nuevoRol
      ) {
        return {
          id: usuario.id,
          roles: [nuevoRol],
        };
      }

      // Buscar o crear el rol solicitado
      const rol = await repositorio.buscarOCrearRol(nuevoRol);
      await repositorio.eliminarRoles(usuarioId);
      await repositorio.asignarRol(usuarioId, rol.id);

      // Respuesta sin información sensible
      return {
        id: usuario.id,
        roles: [nuevoRol],
      };
    });
  }
}
