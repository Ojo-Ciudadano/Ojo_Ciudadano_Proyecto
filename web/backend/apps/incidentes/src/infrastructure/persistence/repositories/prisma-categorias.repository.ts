import { Injectable } from '@nestjs/common';

import type { CategoriaEntity } from '../../../domain/entities/incidente.entity';
import type { CategoriasRepository } from '../../../domain/repositories/categorias.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaCategoriasRepository implements CategoriasRepository {
  constructor(private readonly prisma: PrismaService) {}

  listarOrdenadas(): Promise<CategoriaEntity[]> {
    return this.prisma.categoria.findMany({ orderBy: { nombre: 'asc' } });
  }
}
