import type { CategoriaEntity } from '../entities/incidente.entity';

export interface CategoriasRepository {
  listarOrdenadas(): Promise<CategoriaEntity[]>;
}
