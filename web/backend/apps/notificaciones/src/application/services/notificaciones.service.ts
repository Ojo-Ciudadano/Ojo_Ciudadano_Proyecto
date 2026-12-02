import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { isUUID } from 'class-validator';

import { NOTIFICACIONES_REPOSITORY } from '../ports/notificaciones.repository.port';
import type {
  CreateNotificacionDto,
  NotificacionResponseDto,
} from '../dto/create-notificacion.dto';
import type { CreateNotificacionesMasivasDto } from '../dto/create-notificaciones-masivas.dto';
import type { NotificacionEntity } from '../../domain/entities/notificacion.entity';
import type { NotificacionesRepository } from '../../domain/repositories/notificaciones.repository';

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    @Inject(NOTIFICACIONES_REPOSITORY)
    private readonly notificacionesRepository: NotificacionesRepository,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }
  // Issue #114: obtener las notificaciones del usuario autenticado
  async obtenerMisNotificaciones(
    usuarioId: string,
  ): Promise<NotificacionEntity[]> {
    if (!isUUID(usuarioId, 'all')) {
      throw new BadRequestException(
        'El id de usuario debe ser un UUID valido',
      );
    }

    try {
      return await this.notificacionesRepository.obtenerPorUsuario(usuarioId);
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error desconocido';

      this.logger.error(`Error al consultar notificaciones: ${detalle}`);

      throw new InternalServerErrorException(
        'No se pudieron obtener las notificaciones',
      );
    }
  }

  async marcarLeida(
    id: string,
    usuarioId: string,
  ): Promise<NotificacionResponseDto> {
    if (!isUUID(id, 'all') || !isUUID(usuarioId, 'all')) {
      throw new BadRequestException('El id debe ser un UUID válido');
    }

    const propia =
      await this.notificacionesRepository.obtenerPorIdYUsuario(id, usuarioId);
    if (!propia) {
      throw new ForbiddenException('No tiene permiso sobre esa notificación');
    }

    return this.notificacionesRepository.marcarComoLeida(id);
  }

  async marcarTodasLeidas(usuarioId: string): Promise<{ marcadas: number }> {
    if (!isUUID(usuarioId, 'all')) {
      throw new BadRequestException('El usuario debe ser un UUID válido');
    }

    const marcadas =
      await this.notificacionesRepository.marcarTodasComoLeidas(usuarioId);
    return { marcadas };
  }

  async create(dto: CreateNotificacionDto): Promise<NotificacionResponseDto> {
    if (!isUUID(dto?.usuarioId, 'all')) {
      throw new BadRequestException(
        'El id de usuario debe ser un UUID valido',
      );
    }

    if (!isUUID(dto?.incidenteId, 'all')) {
      throw new BadRequestException(
        'El id de incidente debe ser un UUID valido',
      );
    }

    if (typeof dto?.mensaje !== 'string' || !dto.mensaje.trim()) {
      throw new BadRequestException('El mensaje de notificacion es requerido');
    }

    const mensaje = dto.mensaje.trim();

    try {
      return await this.notificacionesRepository.crear({
        usuarioId: dto.usuarioId,
        incidenteId: dto.incidenteId,
        mensaje,
      });
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(
        `Error al persistir notificacion para incidente ${dto.incidenteId} y usuario ${dto.usuarioId}: ${detalle}`,
      );
      throw new InternalServerErrorException(
        'No se pudo persistir la notificacion',
      );
    }
  }

  async crearMasivas(
    dto: CreateNotificacionesMasivasDto,
  ): Promise<{ creadas: number }> {
    if (!isUUID(dto?.incidenteId, 'all')) {
      throw new BadRequestException(
        'El id de incidente debe ser un UUID valido',
      );
    }

    if (typeof dto?.mensaje !== 'string' || !dto.mensaje.trim()) {
      throw new BadRequestException('El mensaje de notificacion es requerido');
    }

    if (!Array.isArray(dto?.usuarioIds) || dto.usuarioIds.length === 0) {
      throw new BadRequestException('usuarioIds debe ser un arreglo no vacío');
    }

    const mensaje = dto.mensaje.trim();
    const usuarioIds = [...new Set(dto.usuarioIds)].filter((id) =>
      isUUID(id, 'all'),
    );

    if (usuarioIds.length === 0) {
      throw new BadRequestException(
        'Debe proporcionar al menos un usuarioId válido',
      );
    }

    try {
      const creadas = await this.notificacionesRepository.crearMasivas(
        usuarioIds.map((usuarioId) => ({
          usuarioId,
          incidenteId: dto.incidenteId,
          mensaje,
        })),
      );
      return { creadas };
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(
        `Error al persistir notificaciones masivas para incidente ${dto.incidenteId}: ${detalle}`,
      );
      throw new InternalServerErrorException(
        'No se pudieron persistir las notificaciones',
      );
    }
  }
}
