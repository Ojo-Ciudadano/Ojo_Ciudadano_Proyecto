import { Injectable } from '@nestjs/common';

import type { NotificacionEntity } from '../../../domain/entities/notificacion.entity';
import type { NotificacionesRepository } from '../../../domain/repositories/notificaciones.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaNotificacionesRepository
  implements NotificacionesRepository
{
  constructor(private readonly prisma: PrismaService) {}

  obtenerPorUsuario(usuarioId: string): Promise<NotificacionEntity[]> {
    return this.prisma.notificacion.findMany({
      where: { usuarioId },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    });
  }

  obtenerPorIdYUsuario(
    id: string,
    usuarioId: string,
  ): Promise<NotificacionEntity | null> {
    return this.prisma.notificacion.findFirst({
      where: { id, usuarioId },
    });
  }

  marcarComoLeida(id: string): Promise<NotificacionEntity> {
    return this.prisma.notificacion.update({
      where: { id },
      data: { leido: true },
    });
  }

  async marcarTodasComoLeidas(usuarioId: string): Promise<number> {
    const resultado = await this.prisma.notificacion.updateMany({
      where: { usuarioId, leido: false },
      data: { leido: true },
    });
    return resultado.count;
  }

  crear(
    notificacion: Pick<
      NotificacionEntity,
      'usuarioId' | 'incidenteId' | 'mensaje'
    >,
  ): Promise<NotificacionEntity> {
    return this.prisma.notificacion.create({ data: notificacion });
  }

  async crearMasivas(
    notificaciones: Array<
      Pick<NotificacionEntity, 'usuarioId' | 'incidenteId' | 'mensaje'>
    >,
  ): Promise<number> {
    if (notificaciones.length === 0) return 0;

    const incidenteId = notificaciones[0].incidenteId;
    const usuarioIds = [...new Set(notificaciones.map((n) => n.usuarioId))];

    const existentes = await this.prisma.notificacion.findMany({
      where: {
        incidenteId,
        usuarioId: { in: usuarioIds },
      },
      select: { usuarioId: true },
    });

    const yaNotificados = new Set(existentes.map((n) => n.usuarioId));

    const nuevas = notificaciones.filter(
      (n) => !yaNotificados.has(n.usuarioId),
    );

    if (nuevas.length === 0) return 0;

    const resultado = await this.prisma.notificacion.createMany({
      data: nuevas.map((n) => ({
        usuarioId: n.usuarioId,
        incidenteId: n.incidenteId,
        mensaje: n.mensaje,
      })),
    });

    return resultado.count;
  }
}
