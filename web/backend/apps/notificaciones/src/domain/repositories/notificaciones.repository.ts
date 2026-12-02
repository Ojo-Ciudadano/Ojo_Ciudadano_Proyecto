import type { NotificacionEntity } from '../entities/notificacion.entity';

export interface NotificacionesRepository {
  obtenerPorUsuario(usuarioId: string): Promise<NotificacionEntity[]>;
  obtenerPorIdYUsuario(
    id: string,
    usuarioId: string,
  ): Promise<NotificacionEntity | null>;
  marcarComoLeida(id: string): Promise<NotificacionEntity>;
  marcarTodasComoLeidas(usuarioId: string): Promise<number>;
  crear(
    notificacion: Pick<
      NotificacionEntity,
      'usuarioId' | 'incidenteId' | 'mensaje'
    >,
  ): Promise<NotificacionEntity>;
  crearMasivas(
    notificaciones: Array<
      Pick<NotificacionEntity, 'usuarioId' | 'incidenteId' | 'mensaje'>
    >,
  ): Promise<number>;
}
