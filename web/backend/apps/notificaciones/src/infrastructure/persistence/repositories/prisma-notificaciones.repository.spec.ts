import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../prisma/prisma.service';
import { PrismaNotificacionesRepository } from './prisma-notificaciones.repository';

describe('PrismaNotificacionesRepository', () => {
  let repository: PrismaNotificacionesRepository;
  const prisma = {
    notificacion: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrismaNotificacionesRepository,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    repository = module.get(PrismaNotificacionesRepository);
  });

  it('obtiene las notificaciones de un usuario ordenadas por fecha e id descendentes', async () => {
    prisma.notificacion.findMany.mockResolvedValue([]);

    await repository.obtenerPorUsuario('usuario-1');

    expect(prisma.notificacion.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 'usuario-1' },
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
    });
  });

  it('busca una notificación verificando también su usuario propietario', async () => {
    prisma.notificacion.findFirst.mockResolvedValue(null);

    await repository.obtenerPorIdYUsuario('notificacion-1', 'usuario-1');

    expect(prisma.notificacion.findFirst).toHaveBeenCalledWith({
      where: { id: 'notificacion-1', usuarioId: 'usuario-1' },
    });
  });

  it('marca como leída una notificación por id', async () => {
    prisma.notificacion.update.mockResolvedValue({});

    await repository.marcarComoLeida('notificacion-1');

    expect(prisma.notificacion.update).toHaveBeenCalledWith({
      where: { id: 'notificacion-1' },
      data: { leido: true },
    });
  });

  it('retorna el conteo de notificaciones pendientes marcadas como leídas', async () => {
    prisma.notificacion.updateMany.mockResolvedValue({ count: 3 });

    await expect(
      repository.marcarTodasComoLeidas('usuario-1'),
    ).resolves.toBe(3);

    expect(prisma.notificacion.updateMany).toHaveBeenCalledWith({
      where: { usuarioId: 'usuario-1', leido: false },
      data: { leido: true },
    });
  });

  it('crea una notificación con los datos recibidos', async () => {
    const data = {
      usuarioId: 'usuario-1',
      incidenteId: 'incidente-1',
      mensaje: 'Cambio de estado',
    };
    prisma.notificacion.create.mockResolvedValue(data);

    await repository.crear(data);

    expect(prisma.notificacion.create).toHaveBeenCalledWith({ data });
  });
});
