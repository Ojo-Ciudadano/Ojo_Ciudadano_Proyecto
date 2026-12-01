import type {
  AsignacionEntity,
  CategoriaEntity,
  EstadoEntity,
  HistorialEstadoEntity,
  IncidenteDetalladoEntity,
  IncidenteEntity,
  UbicacionEntity,
} from '../entities/incidente.entity';

export type FiltroComuna = { equals: string } | { oneOf: string[] };

export interface FiltrosIncidentes {
  usuarioReportaId?: string;
  estadoId?: string;
  categoriaId?: string;
  comuna?: FiltroComuna;
}

export interface CrearReporteIncidente {
  titulo: string;
  descripcion: string;
  categoriaId: string;
  estadoId: string;
  ubicacion: Omit<UbicacionEntity, 'id'>;
  usuarioReportaId: string;
  nivelPrioridad: number;
}

export interface IncidenteParaCambioEstado
  extends Pick<IncidenteEntity, 'id' | 'titulo' | 'usuarioReportaId'> {
  estado: Pick<EstadoEntity, 'nombre'> | null;
}

export type IncidenteParaAsignacion = Pick<
  IncidenteEntity,
  'id' | 'estadoId' | 'titulo'
>;

export type CrearHistorialEstado = Pick<
  HistorialEstadoEntity,
  'incidenteId' | 'estadoId' | 'usuarioId' | 'observacion'
>;

export type CrearAsignacion = Pick<
  AsignacionEntity,
  'incidenteId' | 'usuarioAsignadoId' | 'asignadoPorId' | 'activa'
>;

export interface IncidentesTransactionRepository {
  bloquearIncidente(id: string): Promise<boolean>;
  buscarParaCambioEstado(
    id: string,
  ): Promise<IncidenteParaCambioEstado | null>;
  buscarEstadoPorNombre(nombre: string): Promise<EstadoEntity | null>;
  actualizarEstado(
    id: string,
    estadoId: string,
  ): Promise<IncidenteDetalladoEntity>;
  crearHistorial(datos: CrearHistorialEstado): Promise<HistorialEstadoEntity>;
  buscarParaAsignacion(
    id: string,
  ): Promise<IncidenteParaAsignacion | null>;
  buscarAsignacionActiva(
    incidenteId: string,
  ): Promise<AsignacionEntity | null>;
  desactivarAsignacion(id: string): Promise<void>;
  crearAsignacion(datos: CrearAsignacion): Promise<AsignacionEntity>;
}

export interface IncidentesRepository {
  listar(filtros: FiltrosIncidentes): Promise<IncidenteDetalladoEntity[]>;
  buscarPorId(id: string): Promise<IncidenteDetalladoEntity | null>;
  buscarId(id: string): Promise<Pick<IncidenteEntity, 'id'> | null>;
  buscarHistorialConEstado(
    incidenteId: string,
  ): Promise<Array<HistorialEstadoEntity & { estado: EstadoEntity }>>;
  buscarAsignacionActiva(
    incidenteId: string,
  ): Promise<AsignacionEntity | null>;
  buscarCategoria(id: string): Promise<CategoriaEntity | null>;
  buscarEstadoPorNombre(nombre: string): Promise<EstadoEntity | null>;
  crearReporte(datos: CrearReporteIncidente): Promise<IncidenteDetalladoEntity>;
  actualizarPrioridad(
    id: string,
    nivelPrioridad: number,
  ): Promise<IncidenteDetalladoEntity>;
  transaccion<T>(
    operacion: (repositorio: IncidentesTransactionRepository) => Promise<T>,
  ): Promise<T>;
}
