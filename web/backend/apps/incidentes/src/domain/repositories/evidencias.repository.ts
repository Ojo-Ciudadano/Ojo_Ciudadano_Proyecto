import type { EvidenciaEntity } from '../entities/incidente.entity';

export type NuevaEvidencia = Pick<
  EvidenciaEntity,
  'id' | 'incidenteId' | 'claveArchivo' | 'tipoMime' | 'tamanoArchivo'
>;

export interface EvidenciasRepository {
  incidenteExiste(id: string): Promise<boolean>;
  crear(datos: NuevaEvidencia): Promise<EvidenciaEntity>;
  listarPorIncidente(incidenteId: string): Promise<EvidenciaEntity[]>;
  buscarPorId(id: string): Promise<EvidenciaEntity | null>;
}
