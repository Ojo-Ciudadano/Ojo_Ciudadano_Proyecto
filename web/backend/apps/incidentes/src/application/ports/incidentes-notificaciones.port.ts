import type { EstadoIncidente } from '../../domain/estado/transiciones-incidente.constants';

export const INCIDENTES_NOTIFICACIONES_PORT = Symbol(
  'INCIDENTES_NOTIFICACIONES_PORT',
);

export interface CambioEstadoEvento {
  incidenteId: string;
  titulo?: string;
  usuarioReportaId: string;
  estadoAnterior?: string;
  estadoNuevo: EstadoIncidente | string;
  observacion?: string;
}

export interface AsignacionIncidenteEvento {
  incidenteId: string;
  titulo?: string;
  usuarioAsignadoId: string;
  esReasignacion?: boolean;
}

export interface NuevoIncidenteEvento {
  incidenteId: string;
  titulo?: string;
  usuarioReportaId: string;
  usuarioIds: string[];
}

export interface IncidentesNotificacionesPort {
  notificarCambioEstado(evento: CambioEstadoEvento): Promise<boolean>;
  notificarAsignacion(evento: AsignacionIncidenteEvento): Promise<boolean>;
  notificarNuevoIncidente(evento: NuevoIncidenteEvento): Promise<boolean>;
}
