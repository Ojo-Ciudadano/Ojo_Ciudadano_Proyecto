import { AsignacionResponseDto } from '../dto/asignacion-response.dto';
import type { AsignacionEntity } from '../../domain/entities/incidente.entity';

export function toAsignacionResponse(
  asignacion: AsignacionEntity,
): AsignacionResponseDto {
  return {
    id: asignacion.id,
    incidenteId: asignacion.incidenteId,
    usuarioAsignadoId: asignacion.usuarioAsignadoId,
    asignadoPorId: asignacion.asignadoPorId,
    fechaAsignacion: asignacion.fechaAsignacion,
    activa: asignacion.activa,
  };
}