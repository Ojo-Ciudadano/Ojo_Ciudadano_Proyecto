import { randomUUID } from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  AVATARES_STORAGE,
  AvatarObjectNotFoundError,
} from '../ports/avatares-storage.port';
import type { AvataresStoragePort } from '../ports/avatares-storage.port';
import { PASSWORD_HASHER } from '../ports/password-hasher.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import { USUARIOS_REPOSITORY } from '../ports/usuarios.repository.port';
import type {
  ActualizarPerfilUsuarioData,
  UsuarioAutenticacionEntity,
  UsuarioEntity,
  UsuarioPerfilEntity,
} from '../../domain/entities/usuario.entity';
import type { UsuariosRepository } from '../../domain/repositories/usuarios.repository';
import { AvatarUploadResponseDto } from '../dto/avatar-response.dto';
import { ListarUsuariosDto } from '../dto/listar-usuarios.dto';
import {
  UpdatePasswordDto,
  UpdatePasswordResponseDto,
} from '../dto/update-password.dto';
import { UpdatePerfilDto } from '../dto/update-perfil.dto';
import { isUUID } from 'class-validator';
import { Role } from '../../domain/roles/role.enum';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB (límite del bucket user-avatars #275)
export const MAX_AVATAR_UPLOAD_PAYLOAD_BYTES = 6 * 1024 * 1024; // 6 MB (límite técnico Multer)
export const AVATAR_PUBLIC_URL = '/usuarios/me/avatar';

const EXTENSIONES_AVATAR: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MIME_POR_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function esFirmaImagenValida(archivo: Buffer, tipoMime: string): boolean {
  if (tipoMime === 'image/jpeg') {
    return (
      archivo.length >= 3 &&
      archivo[0] === 0xff &&
      archivo[1] === 0xd8 &&
      archivo[2] === 0xff
    );
  }
  if (tipoMime === 'image/png') {
    return (
      archivo.length >= 8 &&
      archivo[0] === 0x89 &&
      archivo[1] === 0x50 &&
      archivo[2] === 0x4e &&
      archivo[3] === 0x47 &&
      archivo[4] === 0x0d &&
      archivo[5] === 0x0a &&
      archivo[6] === 0x1a &&
      archivo[7] === 0x0a
    );
  }
  if (tipoMime === 'image/webp') {
    return (
      archivo.length >= 12 &&
      archivo.subarray(0, 4).toString('ascii') === 'RIFF' &&
      archivo.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export interface UploadedAvatarFile {
  fieldname?: string;
  originalname?: string;
  mimetype: string;
  buffer: Buffer;
  size?: number;
}

export interface SubirAvatarInput {
  archivo: Buffer;
  tipoMime: string;
}

interface CrearUsuarioConHash {
  nombre: string;
  email: string;
  passwordHash: string;
  telefono?: string;
}

const ROL_POR_DEFECTO = Role.CIUDADANO;

@Injectable()
export class UsuariosService {
  private readonly logger = new Logger(UsuariosService.name);

  constructor(
    @Inject(USUARIOS_REPOSITORY)
    private readonly usuariosRepository: UsuariosRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,
    @Inject(AVATARES_STORAGE)
    private readonly avataresStorage: AvataresStoragePort,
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

  async listarIdsDestinatariosNotificacion(
    excluirUsuarioId: string,
  ): Promise<string[]> {
    if (!isUUID(excluirUsuarioId, 'all')) {
      throw new BadRequestException(
        'El id de usuario a excluir debe ser un UUID válido',
      );
    }

    return this.usuariosRepository.listarIdsDestinatariosNotificacion(
      excluirUsuarioId,
    );
  }

  // Obtener el perfil del usuario autenticado (Issue #118)
  async obtenerMiPerfil(usuarioId: string): Promise<UsuarioPerfilEntity> {
    const usuario = await this.usuariosRepository.obtenerPerfil(usuarioId);

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    return this.formatearPerfilPublico(usuario);
  }

  // Actualizar nombre y/o teléfono del usuario autenticado (Issue #325)
  async actualizarMiPerfil(
    usuarioId: string,
    datos: UpdatePerfilDto,
  ): Promise<UsuarioPerfilEntity> {
    const actualizacion: ActualizarPerfilUsuarioData = {};

    if (datos.nombre !== undefined) {
      actualizacion.nombre = datos.nombre;
    }

    if (datos.telefono !== undefined) {
      actualizacion.telefono = datos.telefono;
    }

    if (Object.keys(actualizacion).length === 0) {
      throw new BadRequestException(
        'Debe proporcionar al menos un campo para actualizar (nombre o telefono).',
      );
    }

    const actualizado = await this.usuariosRepository.actualizarPerfil(
      usuarioId,
      actualizacion,
    );

    if (!actualizado) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    return this.formatearPerfilPublico(actualizado);
  }

  private formatearPerfilPublico(
    usuario: UsuarioPerfilEntity,
  ): UsuarioPerfilEntity {
    return {
      ...usuario,
      avatar: usuario.avatar ? AVATAR_PUBLIC_URL : null,
    };
  }

  // Cambiar contraseña del usuario autenticado validando la actual (Issue #325)
  async cambiarMiPassword(
    usuarioId: string,
    datos: UpdatePasswordDto,
  ): Promise<UpdatePasswordResponseDto> {
    if (datos.passwordActual === datos.nuevaPassword) {
      throw new BadRequestException(
        'La nueva contraseña debe ser distinta a la contraseña actual.',
      );
    }

    const credenciales =
      await this.usuariosRepository.buscarCredencialesPorId(usuarioId);

    if (!credenciales) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    const passwordActualValida = await this.passwordHasher.verify(
      datos.passwordActual,
      credenciales.passwordHash,
    );

    if (!passwordActualValida) {
      throw new BadRequestException('La contraseña actual es incorrecta.');
    }

    const nuevoHash = await this.passwordHasher.hash(datos.nuevaPassword);
    await this.usuariosRepository.actualizarPasswordHash(usuarioId, nuevoHash);

    return {
      message: 'Contraseña actualizada correctamente.',
    };
  }

  // Extraer y validar la recepción de un único archivo de avatar multipart (Issue #325)
  extraerArchivoAvatar(archivos?: UploadedAvatarFile[]): UploadedAvatarFile {
    if (!archivos || archivos.length === 0) {
      throw new BadRequestException('Debe adjuntar una imagen de avatar.');
    }
    if (archivos.length > 1) {
      throw new BadRequestException(
        'Solo se permite subir una imagen de avatar por solicitud.',
      );
    }
    const [archivo] = archivos;
    if (!archivo?.buffer) {
      throw new BadRequestException('El archivo de avatar es inválido.');
    }
    return archivo;
  }

  // Subir avatar a Supabase Storage (user-avatars) y persistir referencia en el usuario (Issue #325)
  async subirMiAvatar(
    usuarioId: string,
    { archivo, tipoMime }: SubirAvatarInput,
  ): Promise<AvatarUploadResponseDto> {
    const extension = EXTENSIONES_AVATAR[tipoMime];
    if (!extension) {
      throw new BadRequestException(
        'Tipo de archivo no permitido. Use JPEG, PNG o WebP.',
      );
    }
    if (!archivo?.length) {
      throw new BadRequestException('El archivo de avatar está vacío.');
    }
    if (archivo.length > MAX_AVATAR_BYTES) {
      throw new PayloadTooLargeException(
        'La imagen de avatar supera el tamaño máximo de 5 MB.',
      );
    }
    if (!esFirmaImagenValida(archivo, tipoMime)) {
      throw new BadRequestException(
        'El contenido del archivo no corresponde a una imagen válida (JPEG, PNG o WebP).',
      );
    }

    const perfil = await this.usuariosRepository.obtenerPerfil(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    const avatarAnterior =
      await this.usuariosRepository.obtenerClaveAvatar(usuarioId);

    const claveArchivo = `avatars/${usuarioId}/${randomUUID()}.${extension}`;

    // 1) Subir primero al bucket: si falla, se conserva la referencia anterior en BD
    try {
      await this.avataresStorage.upload(claveArchivo, archivo, tipoMime);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new BadGatewayException(
        'No fue posible almacenar la fotografía de perfil.',
      );
    }

    // 2) Persistir la nueva referencia: si falla, compensar borrando el objeto nuevo
    try {
      const actualizado = await this.usuariosRepository.actualizarAvatar(
        usuarioId,
        claveArchivo,
      );
      if (!actualizado) {
        await this.compensarAvatar(claveArchivo);
        throw new NotFoundException('Usuario no encontrado.');
      }
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ServiceUnavailableException
      ) {
        if (error instanceof ServiceUnavailableException) {
          await this.compensarAvatar(claveArchivo);
        }
        throw error;
      }
      this.logger.error(
        `Falló la persistencia del avatar ${claveArchivo}`,
        (error as Error).stack,
      );
      await this.compensarAvatar(claveArchivo);
      throw new InternalServerErrorException(
        'No fue posible actualizar la referencia del avatar.',
      );
    }

    // 3) Limpieza best-effort del avatar anterior si existía
    if (avatarAnterior && avatarAnterior !== claveArchivo) {
      await this.compensarAvatar(avatarAnterior);
    }

    return {
      avatar: AVATAR_PUBLIC_URL,
      tipoMime,
      tamanoArchivo: archivo.length,
    };
  }

  // Descargar el archivo binario del avatar del usuario autenticado desde el bucket privado (Issue #325)
  async obtenerMiAvatar(
    usuarioId: string,
  ): Promise<{ archivo: Buffer; tipoMime: string }> {
    const perfil = await this.usuariosRepository.obtenerPerfil(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    const claveArchivo =
      await this.usuariosRepository.obtenerClaveAvatar(usuarioId);
    if (!claveArchivo) {
      throw new NotFoundException('El usuario no tiene un avatar registrado.');
    }

    try {
      const { buffer, contentType } =
        await this.avataresStorage.download(claveArchivo);
      return {
        archivo: buffer,
        tipoMime: this.resolverTipoMimeAvatar(claveArchivo, contentType),
      };
    } catch (error) {
      if (error instanceof AvatarObjectNotFoundError) {
        this.logger.error(`Avatar sin objeto en storage: ${claveArchivo}`);
        throw new NotFoundException('El archivo de avatar no está disponible.');
      }
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new BadGatewayException(
        'No fue posible recuperar la fotografía de perfil.',
      );
    }
  }

  private resolverTipoMimeAvatar(
    claveArchivo: string,
    contentType?: string,
  ): string {
    if (contentType && EXTENSIONES_AVATAR[contentType]) {
      return contentType;
    }
    const extension = claveArchivo.split('.').pop()?.toLowerCase() ?? '';
    return MIME_POR_EXTENSION[extension] ?? 'application/octet-stream';
  }

  private async compensarAvatar(claveArchivo: string): Promise<void> {
    try {
      await this.avataresStorage.remove(claveArchivo);
    } catch {
      this.logger.warn(
        `No se pudo eliminar el objeto de avatar ${claveArchivo}; requiere limpieza manual.`,
      );
    }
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
