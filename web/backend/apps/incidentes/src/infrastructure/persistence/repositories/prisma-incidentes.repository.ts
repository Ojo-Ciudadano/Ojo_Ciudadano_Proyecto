import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';

import type {
  AsignacionEntity,
  CategoriaEntity,
  EstadoEntity,
  HistorialEstadoEntity,
  IncidenteDetalladoEntity,
  IncidenteEntity,
} from '../../../domain/entities/incidente.entity';
import type {
  CrearAsignacion,
  CrearHistorialEstado,
  CrearReporteIncidente,
  FiltrosIncidentes,
  IncidentesRepository,
  IncidentesTransactionRepository,
} from '../../../domain/repositories/incidentes.repository';
import { PrismaService } from '../prisma/prisma.service';

const INCIDENTE_INCLUDE = {
  categoria: true,
  estado: true,
  ubicacion: true,
  evidencias: {
    select: {
      id: true,
      incidenteId: true,
      tipoMime: true,
      tamanoArchivo: true,
      fechaCreacion: true,
    },
    orderBy: { fechaCreacion: 'asc' },
  },
} satisfies Prisma.IncidenteInclude;

@Injectable()
export class PrismaIncidentesRepository implements IncidentesRepository {
  constructor(private readonly prisma: PrismaService) {}

  listar(filtros: FiltrosIncidentes): Promise<IncidenteDetalladoEntity[]> {
    const where: Prisma.IncidenteWhereInput = {};
    if (filtros.usuarioReportaId) {
      where.usuarioReportaId = filtros.usuarioReportaId;
    }
    if (filtros.estadoId) where.estadoId = filtros.estadoId;
    if (filtros.categoriaId) where.categoriaId = filtros.categoriaId;

    if (filtros.comuna) {
      const comuna = 'equals' in filtros.comuna
        ? { equals: filtros.comuna.equals, mode: 'insensitive' as const }
        : { in: filtros.comuna.oneOf, mode: 'insensitive' as const };
      where.ubicacion = { is: { comuna } };
    }

    return this.prisma.incidente.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      include: INCIDENTE_INCLUDE,
      orderBy: { fechaCreacion: 'desc' },
    });
  }

  buscarPorId(id: string): Promise<IncidenteDetalladoEntity | null> {
    return this.prisma.incidente.findUnique({
      where: { id },
      include: INCIDENTE_INCLUDE,
    });
  }

  buscarId(id: string): Promise<Pick<IncidenteEntity, 'id'> | null> {
    return this.prisma.incidente.findUnique({
      where: { id },
      select: { id: true },
    });
  }

  buscarHistorialConEstado(
    incidenteId: string,
  ): Promise<Array<HistorialEstadoEntity & { estado: EstadoEntity }>> {
    return this.prisma.historialEstado.findMany({
      where: { incidenteId },
      include: { estado: true },
      orderBy: [{ fecha: 'asc' }, { id: 'asc' }],
    });
  }

  buscarAsignacionActiva(
    incidenteId: string,
  ): Promise<AsignacionEntity | null> {
    return this.prisma.asignacion.findFirst({
      where: { incidenteId, activa: true },
      orderBy: { fechaAsignacion: 'desc' },
    });
  }

  buscarCategoria(id: string): Promise<CategoriaEntity | null> {
    return this.prisma.categoria.findUnique({ where: { id } });
  }

  buscarEstadoPorNombre(nombre: string): Promise<EstadoEntity | null> {
    return this.prisma.estado.findFirst({ where: { nombre } });
  }

  crearReporte(
    datos: CrearReporteIncidente,
  ): Promise<IncidenteDetalladoEntity> {
    const { ubicacion, ...incidenteData } = datos;

    return this.prisma.$transaction(async (transaction) => {
      const nuevaUbicacion = await transaction.ubicacion.create({
        data: ubicacion,
      });
      const incidente = await transaction.incidente.create({
        data: { ...incidenteData, ubicacionId: nuevaUbicacion.id },
        include: INCIDENTE_INCLUDE,
      });
      await transaction.historialEstado.create({
        data: {
          incidenteId: incidente.id,
          estadoId: datos.estadoId,
          usuarioId: datos.usuarioReportaId,
          observacion: 'Reporte creado',
        },
      });
      return incidente;
    });
  }

  actualizarPrioridad(
    id: string,
    nivelPrioridad: number,
  ): Promise<IncidenteDetalladoEntity> {
    return this.prisma.incidente.update({
      where: { id },
      data: { nivelPrioridad },
      include: INCIDENTE_INCLUDE,
    });
  }

  transaccion<T>(
    operacion: (repositorio: IncidentesTransactionRepository) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction((transaction) =>
      operacion(new PrismaIncidentesTransactionRepository(transaction)),
    );
  }
}

class PrismaIncidentesTransactionRepository
  implements IncidentesTransactionRepository
{
  constructor(private readonly transaction: Prisma.TransactionClient) {}

  async bloquearIncidente(id: string): Promise<boolean> {
    const filas = await this.transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM incidente WHERE id = ${id}::uuid FOR UPDATE
    `;
    return filas.length > 0;
  }

  buscarParaCambioEstado(id: string) {
    return this.transaction.incidente.findUnique({
      where: { id },
      select: {
        id: true,
        titulo: true,
        usuarioReportaId: true,
        estado: { select: { nombre: true } },
      },
    });
  }

  buscarEstadoPorNombre(nombre: string): Promise<EstadoEntity | null> {
    return this.transaction.estado.findUnique({ where: { nombre } });
  }

  actualizarEstado(
    id: string,
    estadoId: string,
  ): Promise<IncidenteDetalladoEntity> {
    return this.transaction.incidente.update({
      where: { id },
      data: { estadoId },
      include: INCIDENTE_INCLUDE,
    });
  }

  crearHistorial(datos: CrearHistorialEstado) {
    return this.transaction.historialEstado.create({ data: datos });
  }

  buscarParaAsignacion(id: string) {
    return this.transaction.incidente.findUnique({
      where: { id },
      select: { id: true, estadoId: true, titulo: true },
    });
  }

  buscarAsignacionActiva(
    incidenteId: string,
  ): Promise<AsignacionEntity | null> {
    return this.transaction.asignacion.findFirst({
      where: { incidenteId, activa: true },
      orderBy: { fechaAsignacion: 'desc' },
    });
  }

  async desactivarAsignacion(id: string): Promise<void> {
    await this.transaction.asignacion.update({
      where: { id },
      data: { activa: false },
    });
  }

  crearAsignacion(datos: CrearAsignacion): Promise<AsignacionEntity> {
    return this.transaction.asignacion.create({ data: datos });
  }
}
