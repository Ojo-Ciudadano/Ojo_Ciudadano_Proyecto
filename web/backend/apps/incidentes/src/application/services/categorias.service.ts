import { Inject, Injectable } from '@nestjs/common';

import { CATEGORIAS_REPOSITORY } from '../ports/categorias.repository.port';
import type { CategoriasRepository } from '../../domain/repositories/categorias.repository';

@Injectable()
export class CategoriasService {
  constructor(
    @Inject(CATEGORIAS_REPOSITORY)
    private readonly categoriasRepository: CategoriasRepository,
  ) {}

  findAll() {
    return this.categoriasRepository.listarOrdenadas();
  }
}