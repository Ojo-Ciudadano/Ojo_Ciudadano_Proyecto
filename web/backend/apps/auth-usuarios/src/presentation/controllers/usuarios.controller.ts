import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Body,
  Query,
  Param,
  ParseUUIDPipe,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';

import type { Request, Response } from 'express';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiExcludeEndpoint,
  ApiParam,
  ApiProduces,
} from '@nestjs/swagger';

import { AuthGuard } from '@nestjs/passport';
import { InternalServiceGuard } from '../../infrastructure/security/internal-service.guard';

import { AvatarUploadResponseDto } from '../../application/dto/avatar-response.dto';
import {
  ListarUsuariosDto,
  UsuariosPaginadosResponseDto,
} from '../../application/dto/listar-usuarios.dto';
import { PerfilUsuarioDto } from '../../application/dto/perfil-usuario.dto';
import {
  UpdatePasswordDto,
  UpdatePasswordResponseDto,
} from '../../application/dto/update-password.dto';
import { UpdatePerfilDto } from '../../application/dto/update-perfil.dto';
import {
  UpdateUsuarioRolDto,
  UpdateUsuarioRolResponseDto,
} from '../../application/dto/update-usuario-rol.dto';
import { UsuarioConRolesDto } from '../../application/dto/usuario-con-roles.dto';

import {
  MAX_AVATAR_UPLOAD_PAYLOAD_BYTES,
  UsuariosService,
  type UploadedAvatarFile,
} from '../../application/services/usuarios.service';
import { RolesGuard } from '../../infrastructure/security/roles.guard';
import { Roles } from '../../infrastructure/security/roles.decorator';
import { Role } from '../../domain/roles/role.enum';

@ApiTags('Usuarios')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  // Obtener el perfil del usuario autenticado (Issue #118)
  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obtener el perfil y roles vigentes del usuario autenticado',
    description:
      'Resuelve exclusivamente el perfil del usuario portador del token Bearer JWT (claim sub) y devuelve sus roles vigentes en PostgreSQL (#118). Acceso permitido para roles ADMIN y CIUDADANO.',
  })
  @ApiResponse({
    status: 200,
    description: 'Perfil obtenido correctamente.',
    type: PerfilUsuarioDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado o ausente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  async obtenerMiPerfil(
    @Req() request: Request & { user: { userId: string } },
  ) {
    return this.usuariosService.obtenerMiPerfil(request.user.userId);
  }

  // Editar nombre y/o teléfono del usuario autenticado (Issue #325)
  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Editar nombre y teléfono del usuario autenticado',
    description:
      'Actualiza el nombre y/o teléfono exclusivamente de la cuenta identificada por el token Bearer JWT, conservando el rol, el correo electrónico y los demás campos ajenos a la edición (#325).',
  })
  @ApiResponse({
    status: 200,
    description: 'Perfil actualizado correctamente (sin datos sensibles).',
    type: PerfilUsuarioDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Datos de entrada inválidos, cuerpo vacío o intento de modificar campos no permitidos.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado o ausente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  async actualizarMiPerfil(
    @Req() request: Request & { user: { userId: string } },
    @Body() datos: UpdatePerfilDto,
  ) {
    return this.usuariosService.actualizarMiPerfil(request.user.userId, datos);
  }

  // Cambiar contraseña del usuario autenticado (Issue #325)
  @Patch('me/password')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cambiar la contraseña del usuario autenticado',
    description:
      'Valida la contraseña actual del usuario portador del JWT y guarda de forma segura el hash de la nueva contraseña (#325).',
  })
  @ApiResponse({
    status: 200,
    description: 'Contraseña actualizada correctamente.',
    type: UpdatePasswordResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Contraseña actual incorrecta, nueva contraseña igual a la actual o validaciones de DTO incumplidas.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado o ausente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  async cambiarMiPassword(
    @Req() request: Request & { user: { userId: string } },
    @Body() datos: UpdatePasswordDto,
  ) {
    return this.usuariosService.cambiarMiPassword(request.user.userId, datos);
  }

  // Subir o reemplazar la fotografía de perfil del usuario autenticado (Issue #325)
  @Post('me/avatar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    AnyFilesInterceptor({
      limits: {
        fileSize: MAX_AVATAR_UPLOAD_PAYLOAD_BYTES,
      },
    }),
  )
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Subir o actualizar el avatar del usuario autenticado',
    description:
      'Recibe una única imagen multipart/form-data (JPEG, PNG o WebP, máx. 5 MB), la almacena en el bucket privado de avatares en Supabase Storage y actualiza la referencia del usuario autenticado conservando la anterior si la carga falla (#325).',
  })
  @ApiBody({
    description:
      'Formulario multipart/form-data con una única imagen de perfil (image/jpeg, image/png o image/webp, máx. 5 MB).',
    schema: {
      type: 'object',
      required: ['avatar'],
      properties: {
        avatar: {
          type: 'string',
          format: 'binary',
          description: 'Imagen de perfil (JPEG, PNG o WebP, máx. 5 MB)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Avatar almacenado y referencia actualizada correctamente.',
    type: AvatarUploadResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Archivo ausente, múltiple, vacío o formato MIME no permitido.',
  })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado o ausente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  @ApiResponse({
    status: 413,
    description: 'La imagen supera el límite máximo permitido de 5 MB.',
  })
  @ApiResponse({
    status: 502,
    description: 'Fallo al almacenar la imagen en Supabase Storage.',
  })
  @ApiResponse({
    status: 503,
    description:
      'Servicio de almacenamiento de avatares no disponible temporalmente.',
  })
  async subirMiAvatar(
    @Req() request: Request & { user: { userId: string } },
    @UploadedFiles() archivos?: UploadedAvatarFile[],
  ): Promise<AvatarUploadResponseDto> {
    const archivo = this.usuariosService.extraerArchivoAvatar(archivos);
    return this.usuariosService.subirMiAvatar(request.user.userId, {
      archivo: archivo.buffer,
      tipoMime: archivo.mimetype,
    });
  }

  // Obtener el archivo binario del avatar del usuario autenticado (Issue #325)
  @Get('me/avatar')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Descargar el avatar del usuario autenticado',
    description:
      'Transmite la fotografía de perfil almacenada en el bucket privado de Supabase Storage para la cuenta autenticada (#325).',
  })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @ApiResponse({
    status: 200,
    description: 'Imagen binaria del avatar.',
    schema: {
      type: 'string',
      format: 'binary',
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Token inválido, expirado o ausente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado o sin avatar registrado.',
  })
  @ApiResponse({
    status: 502,
    description: 'No fue posible recuperar la fotografía desde Storage.',
  })
  @ApiResponse({
    status: 503,
    description:
      'Almacenamiento de avatares no disponible temporalmente.',
  })
  async obtenerMiAvatar(
    @Req() request: Request & { user: { userId: string } },
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { archivo, tipoMime } = await this.usuariosService.obtenerMiAvatar(
      request.user.userId,
    );

    res.setHeader('Content-Type', tipoMime);
    res.setHeader('Content-Length', archivo.length.toString());
    res.setHeader('Cache-Control', 'private, no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");

    return new StreamableFile(archivo);
  }

  // Endpoint interno: destinatarios para notificaciones de nuevos incidentes.
  @Get('destinatarios-notificacion/:excluirId')
  @UseGuards(InternalServiceGuard)
  @ApiExcludeEndpoint()
  async listarDestinatariosNotificacion(
    @Param('excluirId', ParseUUIDPipe) excluirId: string,
  ) {
    return this.usuariosService.listarIdsDestinatariosNotificacion(excluirId);
  }

  // Obtener usuario por ID con sus roles vigentes (Issue #123)
  @Get(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obtener usuario por ID con sus roles vigentes (Solo ADMIN)',
    description:
      'Consulta la información y roles vigentes de un usuario específico por su UUID (#123). Restringido al rol ADMIN.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID del usuario a consultar',
    example: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12',
  })
  @ApiResponse({
    status: 200,
    description: 'Usuario obtenido correctamente.',
    type: UsuarioConRolesDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Usuario no autenticado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Acceso permitido únicamente a administradores.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  async obtenerUsuarioPorId(@Param('id') id: string) {
    return this.usuariosService.obtenerUsuarioPorIdConRoles(id);
  }

  // Listar usuarios con paginación y filtro por rol (Issue #121)
  @Get()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar usuarios con paginación y filtro opcional por rol (Solo ADMIN)',
    description:
      'Devuelve un listado paginado de usuarios ordenado por fechaRegistro descendente con metadatos de paginación (page, limit, total, totalPages) y filtro opcional por rol ADMIN o CIUDADANO (#121).',
  })
  @ApiResponse({
    status: 200,
    description: 'Listado paginado de usuarios obtenido correctamente.',
    type: UsuariosPaginadosResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Parámetros de consulta inválidos (page < 1, limit > 100 o rol no válido).',
  })
  @ApiResponse({
    status: 401,
    description: 'Usuario no autenticado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Acceso permitido únicamente a administradores.',
  })
  async listarUsuarios(@Query() filtros: ListarUsuariosDto) {
    return this.usuariosService.listarUsuarios(filtros);
  }

  // Cambiar el rol de un usuario (Issue #122)
  @Patch(':id/rol')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cambiar el rol de un usuario (Solo ADMIN)',
    description:
      'Permite a un administrador cambiar el rol de un usuario a ADMIN o CIUDADANO (#122). Impide que un administrador se quite su propio rol ADMIN (403 Forbidden).',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID del usuario cuyo rol se actualizará',
    example: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12',
  })
  @ApiResponse({
    status: 200,
    description: 'Rol actualizado correctamente.',
    type: UpdateUsuarioRolResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'UUID o rol inválido.',
  })
  @ApiResponse({
    status: 401,
    description: 'Usuario no autenticado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Permisos insuficientes o intento de autodegradación de rol ADMIN.',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuario no encontrado.',
  })
  async actualizarRolUsuario(
    @Param('id', new ParseUUIDPipe()) usuarioId: string,
    @Body() datos: UpdateUsuarioRolDto,
    @Req() request: Request & { user: { userId: string } },
  ) {
    return this.usuariosService.actualizarRolUsuario(
      usuarioId,
      datos.rol,
      request.user.userId,
    );
  }
}
