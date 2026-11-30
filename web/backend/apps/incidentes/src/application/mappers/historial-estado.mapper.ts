import { HistorialEstadoResponseDto } from '../dto/historial-estado-response.dto';
import type {
  EstadoEntity,
  HistorialEstadoEntity,
} from '../../domain/entities/incidente.entity';

export function toHistorialEstadoResponse(
  registro: HistorialEstadoEntity & { estado: EstadoEntity },
): HistorialEstadoResponseDto {
  return {
    id: registro.id,
    incidenteId: registro.incidenteId,
    estado: {
      id: registro.estado.id,
      nombre: registro.estado.nombre,
      orden: registro.estado.orden,
    },
    usuarioId: registro.usuarioId,
    observacion: registro.observacion ?? null,
    fecha: registro.fecha,
  };
}