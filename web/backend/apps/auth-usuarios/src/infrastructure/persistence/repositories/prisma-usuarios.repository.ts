import { Injectable } from '@nestjs/common';

import type {
  ActualizarPerfilUsuarioData,
  UsuarioAutenticacionEntity,
  UsuarioConRolesEntity,
  UsuarioCredencialesEntity,
  UsuarioEntity,
  UsuarioPerfilEntity,
  UsuarioPublicEntity,
} from '../../../domain/entities/usuario.entity';
import type { RolEntity } from '../../../domain/entities/usuario.entity';
import type { Role } from '../../../domain/roles/role.enum';
import type {
  UsuariosRepository,
  UsuariosRepositoryTransaction,
} from '../../../domain/repositories/usuarios.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaUsuariosRepository implements UsuariosRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorCorreo(email: string): Promise<UsuarioEntity | null> {
    return this.prisma.usuario.findUnique({ where: { email } });
  }

  buscarPorCorreoConRoles(
    email: string,
  ): Promise<UsuarioAutenticacionEntity | null> {
    return this.prisma.usuario.findUnique({
      where: { email },
      include: { roles: { include: { rol: true } } },
    });
  }

  crear(
    usuario: Pick<UsuarioEntity, 'nombre' | 'email' | 'passwordHash'> & {
      telefono?: string;
    },
  ): Promise<UsuarioEntity> {
    return this.prisma.usuario.create({
      data: usuario,
      select: {
        id: true,
        nombre: true,
        email: true,
        passwordHash: true,
        telefono: true,
        fechaRegistro: true,
      },
    });
  }

  buscarPorIdConRoles(
    usuarioId: string,
  ): Promise<UsuarioConRolesEntity | null> {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nombre: true,
        email: true,
        telefono: true,
        roles: {
          select: {
            rol: {
              select: {
                id: true,
                nombre: true,
              },
            },
          },
        },
      },
    });
  }

  buscarCredencialesPorId(
    usuarioId: string,
  ): Promise<UsuarioCredencialesEntity | null> {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        passwordHash: true,
      },
    });
  }

  async listar(opciones: {
    skip: number;
    take: number;
    rol?: Role;
  }): Promise<{ usuarios: UsuarioPublicEntity[]; total: number }> {
    const where = opciones.rol
      ? {
          roles: {
            some: {
              rol: {
                nombre: opciones.rol,
              },
            },
          },
        }
      : {};

    const [usuarios, total] = await this.prisma.$transaction([
      this.prisma.usuario.findMany({
        where,
        skip: opciones.skip,
        take: opciones.take,
        orderBy: [{ fechaRegistro: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          nombre: true,
          email: true,
          telefono: true,
          fechaRegistro: true,
          roles: {
            select: {
              rol: {
                select: {
                  nombre: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.usuario.count({ where }),
    ]);

    return {
      usuarios: usuarios.map((usuario) => ({
        ...usuario,
        roles: usuario.roles.map((relacion) => relacion.rol.nombre),
      })),
      total,
    };
  }

  async obtenerPerfil(
    usuarioId: string,
  ): Promise<UsuarioPerfilEntity | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nombre: true,
        email: true,
        telefono: true,
        avatar: true,
        fechaRegistro: true,
        roles: {
          select: {
            rol: {
              select: {
                nombre: true,
              },
            },
          },
        },
      },
    });

    if (!usuario) {
      return null;
    }

    return {
      ...usuario,
      roles: usuario.roles.map((relacion) => relacion.rol.nombre),
    };
  }

  async actualizarPerfil(
    usuarioId: string,
    datos: ActualizarPerfilUsuarioData,
  ): Promise<UsuarioPerfilEntity | null> {
    const existente = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { id: true },
    });

    if (!existente) {
      return null;
    }

    const actualizado = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: datos,
      select: {
        id: true,
        nombre: true,
        email: true,
        telefono: true,
        avatar: true,
        fechaRegistro: true,
        roles: {
          select: {
            rol: {
              select: {
                nombre: true,
              },
            },
          },
        },
      },
    });

    return {
      ...actualizado,
      roles: actualizado.roles.map((relacion) => relacion.rol.nombre),
    };
  }

  async actualizarPasswordHash(
    usuarioId: string,
    passwordHash: string,
  ): Promise<void> {
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { passwordHash },
      select: { id: true },
    });
  }

  async obtenerClaveAvatar(usuarioId: string): Promise<string | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { avatar: true },
    });

    return usuario?.avatar ?? null;
  }

  async actualizarAvatar(
    usuarioId: string,
    claveAvatar: string | null,
  ): Promise<UsuarioPerfilEntity | null> {
    const existente = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { id: true },
    });

    if (!existente) {
      return null;
    }

    const actualizado = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { avatar: claveAvatar },
      select: {
        id: true,
        nombre: true,
        email: true,
        telefono: true,
        avatar: true,
        fechaRegistro: true,
        roles: {
          select: {
            rol: {
              select: {
                nombre: true,
              },
            },
          },
        },
      },
    });

    return {
      ...actualizado,
      roles: actualizado.roles.map((relacion) => relacion.rol.nombre),
    };
  }

  buscarOCrearRol(nombre: string): Promise<RolEntity> {
    return this.prisma.rol.upsert({
      where: { nombre },
      update: {},
      create: { nombre },
    });
  }

  async asignarRol(usuarioId: string, rolId: string): Promise<void> {
    await this.prisma.usuarioRol.create({
      data: { usuarioId, rolId },
    });
  }

  async listarIdsDestinatariosNotificacion(
    excluirUsuarioId: string,
  ): Promise<string[]> {
    const usuarios = await this.prisma.usuario.findMany({
      where: { id: { not: excluirUsuarioId } },
      select: { id: true },
    });

    return usuarios.map((usuario) => usuario.id);
  }

  transaccion<T>(
    operacion: (repositorio: UsuariosRepositoryTransaction) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction((tx) =>
      operacion({
        buscarPorIdConRoles: (usuarioId) =>
          tx.usuario.findUnique({
            where: { id: usuarioId },
            select: {
              id: true,
              roles: {
                select: {
                  rol: {
                    select: {
                      id: true,
                      nombre: true,
                    },
                  },
                },
              },
            },
          }),
        buscarOCrearRol: (nombre) =>
          tx.rol.upsert({
            where: { nombre },
            update: {},
            create: { nombre },
          }),
        eliminarRoles: async (usuarioId) => {
          await tx.usuarioRol.deleteMany({ where: { usuarioId } });
        },
        asignarRol: async (usuarioId, rolId) => {
          await tx.usuarioRol.create({
            data: { usuarioId, rolId },
          });
        },
      }),
    );
  }
}
