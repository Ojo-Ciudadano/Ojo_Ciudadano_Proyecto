import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isUUID } from 'class-validator';

import type {
  AsignacionIncidenteEvento,
  CambioEstadoEvento,
  IncidentesNotificacionesPort,
  NuevoIncidenteEvento,
} from '../../application/ports/incidentes-notificaciones.port';
import { buildInternalServiceHeaders } from '../security/internal-service-token';

const NOTIFICACIONES_FETCH_TIMEOUT_MS = 3_000;
const NOTIFICACIONES_BATCH_SIZE = 500;

export type {
  AsignacionIncidenteEvento,
  CambioEstadoEvento,
  NuevoIncidenteEvento,
} from '../../application/ports/incidentes-notificaciones.port';

export interface CrearNotificacionPayload {
  usuarioId: string;
  incidenteId: string;
  mensaje: string;
}

/**
 *Construye una descripción comprensible del cambio de estado de un incidente
 * para ser consultada posteriormente por el ciudadano en la aplicación móvil.
 */
export function construirMensajeCambioEstado(
  evento: CambioEstadoEvento,
): string {
  const tituloLimpio = evento.titulo?.trim();
  const referenciaIncidente = tituloLimpio
    ? `Tu incidente "${tituloLimpio}"`
    : 'Tu incidente reportado';

  const transicion = evento.estadoAnterior
    ? `cambió de estado de "${evento.estadoAnterior}" a "${evento.estadoNuevo}"`
    : `cambió de estado a "${evento.estadoNuevo}"`;

  const observacionLimpia = evento.observacion?.trim();
  if (observacionLimpia) {
    return `${referenciaIncidente} ${transicion}. Observación: ${observacionLimpia}`;
  }

  return `${referenciaIncidente} ${transicion}.`;
}

/**
 * Construye una descripción comprensible cuando se asigna o reasigna un
 * responsable a un incidente.
 */
export function construirMensajeAsignacion(
  evento: AsignacionIncidenteEvento,
): string {
  const tituloLimpio = evento.titulo?.trim();
  const referenciaIncidente = tituloLimpio
    ? `el incidente "${tituloLimpio}"`
    : 'un incidente';

  const accion = evento.esReasignacion
    ? 'Se te ha reasignado como responsable de'
    : 'Se te ha asignado como responsable de';

  return `${accion} ${referenciaIncidente}.`;
}

export function construirMensajeNuevoIncidente(
  evento: Pick<NuevoIncidenteEvento, 'titulo'>,
): string {
  const tituloLimpio = evento.titulo?.trim();
  return tituloLimpio
    ? `Se ha reportado un nuevo incidente: "${tituloLimpio}".`
    : 'Se ha reportado un nuevo incidente.';
}

@Injectable()
export class IncidentesNotificacionesClient
  implements IncidentesNotificacionesPort
{
  private readonly logger = new Logger(IncidentesNotificacionesClient.name);

  constructor(@Optional() private readonly configService?: ConfigService) {}

  getBaseUrl(): string {
    return (
      this.configService?.get<string>('NOTIFICACIONES_SERVICE_URL') ??
      process.env.NOTIFICACIONES_SERVICE_URL ??
      'http://localhost:3003'
    );
  }

  async notificarCambioEstado(evento: CambioEstadoEvento): Promise<boolean> {
    if (
      !isUUID(evento?.usuarioReportaId, 'all') ||
      !isUUID(evento?.incidenteId, 'all') ||
      !evento?.estadoNuevo?.trim()
    ) {
      this.logger.warn(
        `Evento de cambio de estado omitido por datos incompletos para incidente ${evento?.incidenteId ?? 'desconocido'}`,
      );
      return false;
    }

    const mensaje = construirMensajeCambioEstado(evento);
    return this.enviarNotificacion({
      usuarioId: evento.usuarioReportaId,
      incidenteId: evento.incidenteId,
      mensaje,
    });
  }

  async notificarAsignacion(
    evento: AsignacionIncidenteEvento,
  ): Promise<boolean> {
    if (
      !isUUID(evento?.usuarioAsignadoId, 'all') ||
      !isUUID(evento?.incidenteId, 'all')
    ) {
      this.logger.warn(
        `Evento de asignacion omitido por datos incompletos para incidente ${evento?.incidenteId ?? 'desconocido'}`,
      );
      return false;
    }

    const mensaje = construirMensajeAsignacion(evento);
    return this.enviarNotificacion({
      usuarioId: evento.usuarioAsignadoId,
      incidenteId: evento.incidenteId,
      mensaje,
    });
  }

  async notificarNuevoIncidente(
    evento: NuevoIncidenteEvento,
  ): Promise<boolean> {
    if (
      !isUUID(evento?.incidenteId, 'all') ||
      !isUUID(evento?.usuarioReportaId, 'all')
    ) {
      this.logger.warn(
        `Evento de nuevo incidente omitido por datos incompletos para incidente ${evento?.incidenteId ?? 'desconocido'}`,
      );
      return false;
    }

    const usuarioIds = Array.isArray(evento.usuarioIds)
      ? evento.usuarioIds.filter(
          (id) =>
            isUUID(id, 'all') && id !== evento.usuarioReportaId,
        )
      : [];

    if (usuarioIds.length === 0) {
      return true;
    }

    const mensaje = construirMensajeNuevoIncidente(evento);
    const baseUrl = this.getBaseUrl().replace(/\/+$/, '');
    const url = `${baseUrl}/notificaciones/masivas`;
    const headers = {
      'content-type': 'application/json',
      ...buildInternalServiceHeaders(this.configService),
    };

    let todosOk = true;
    for (let i = 0; i < usuarioIds.length; i += NOTIFICACIONES_BATCH_SIZE) {
      const lote = usuarioIds.slice(i, i + NOTIFICACIONES_BATCH_SIZE);
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            usuarioIds: lote,
            incidenteId: evento.incidenteId,
            mensaje,
          }),
          signal: AbortSignal.timeout(NOTIFICACIONES_FETCH_TIMEOUT_MS),
        });

        if (!response.ok) {
          this.logger.warn(
            `El microservicio de notificaciones respondio con estado ${response.status} al registrar notificaciones para nuevo incidente ${evento.incidenteId}`,
          );
          todosOk = false;
        }
      } catch (error) {
        const detalle =
          error instanceof Error ? error.message : 'Error desconocido';
        this.logger.error(
          `Fallo controlado al enviar notificaciones masivas a ${url} para incidente ${evento.incidenteId}: ${detalle}`,
        );
        todosOk = false;
      }
    }

    return todosOk;
  }

  async enviarNotificacion(
    payload: CrearNotificacionPayload,
  ): Promise<boolean> {
    const baseUrl = this.getBaseUrl().replace(/\/+$/, '');
    const url = `${baseUrl}/notificaciones`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...buildInternalServiceHeaders(this.configService),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(NOTIFICACIONES_FETCH_TIMEOUT_MS),
      });

      if (!response.ok) {
        this.logger.warn(
          `El microservicio de notificaciones respondio con estado ${response.status} al registrar notificacion para incidente ${payload.incidenteId}`,
        );
        return false;
      }

      return true;
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(
        `Fallo controlado al enviar notificacion a ${url} para incidente ${payload.incidenteId}: ${detalle}`,
      );
      return false;
    }
  }
}
