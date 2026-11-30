import { Injectable } from '@nestjs/common';

import type { EvidenciaEntity } from '../../../domain/entities/incidente.entity';
import type {
  EvidenciasRepository,
  NuevaEvidencia,
} from '../../../domain/repositories/evidencias.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaEvidenciasRepository implements EvidenciasRepository {
  constructor(private readonly prisma: PrismaService) {}

  async incidenteExiste(id: string): Promise<boolean> {
    const incidente = await this.prisma.incidente.findUnique({
      where: { id },
      select: { id: true },
    });
    return incidente !== null;
  }

  crear(datos: NuevaEvidencia): Promise<EvidenciaEntity> {
    return this.prisma.evidencia.create({ data: datos });
  }

  listarPorIncidente(incidenteId: string): Promise<EvidenciaEntity[]> {
    return this.prisma.evidencia.findMany({
      where: { incidenteId },
      orderBy: { fechaCreacion: 'asc' },
    });
  }

  buscarPorId(id: string): Promise<EvidenciaEntity | null> {
    return this.prisma.evidencia.findUnique({ where: { id } });
  }
}
