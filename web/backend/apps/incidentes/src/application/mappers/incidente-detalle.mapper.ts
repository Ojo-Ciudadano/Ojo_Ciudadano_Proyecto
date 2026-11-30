import { AsignacionResponseDto } from '../dto/asignacion-response.dto';
import { HistorialEstadoResponseDto } from '../dto/historial-estado-response.dto';
import { IncidenteDetalleResponseDto } from '../dto/incidente-detalle-response.dto';
import { toIncidenteResponse } from './incidente.mapper';
import type { IncidenteDetalladoEntity } from '../../domain/entities/incidente.entity';

export function toIncidenteDetalleResponse(
  incidente: IncidenteDetalladoEntity,
  historial: HistorialEstadoResponseDto[],
  asignacionActiva: AsignacionResponseDto | null,
): IncidenteDetalleResponseDto {
  return {
    ...toIncidenteResponse(incidente),
    historial,
    asignacionActiva,
  };
}