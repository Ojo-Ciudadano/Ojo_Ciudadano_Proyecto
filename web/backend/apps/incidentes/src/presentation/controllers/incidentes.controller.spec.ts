import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';

import { JwtAuthGuard } from '../../infrastructure/security/jwt-auth.guard';
import { ROLES_KEY } from '../../infrastructure/security/roles.decorator';
import { Role } from '../../domain/roles/role.enum';
import { IncidentesController } from './incidentes.controller';
import { IncidentesService } from '../../application/services/incidentes.service';

describe('IncidentesController', () => {
  let controller: IncidentesController;
  const mockService = {
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({ id: '1' }),
    findHistorial: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: '1' }),
    updatePrioridad: jest.fn().mockResolvedValue({ id: '1', nivelPrioridad: 4 }),
    updateEstado: jest.fn().mockResolvedValue({
      id: '1',
      estado: { nombre: 'En revisión' },
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IncidentesController],
      providers: [
        { provide: IncidentesService, useValue: mockService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: () => true,
      })
      .compile();

    controller = module.get<IncidentesController>(IncidentesController);
    jest.clearAllMocks();
  });

  it('delega findAll al service sin filtro', async () => {
    await controller.findAll({});
    expect(mockService.findAll).toHaveBeenCalledWith({});
  });

  it('delega findAll con filtros combinados', async () => {
    const filtros = {
      usuarioReportaId: 'uuid-1',
      estadoId: 'uuid-2',
      categoriaId: 'uuid-3',
      comuna: 'Temuco',
    };

    await controller.findAll(filtros);
    expect(mockService.findAll).toHaveBeenCalledWith(filtros);
  });

  it('delega findOne con el id', async () => {
    await controller.findOne('1');
    expect(mockService.findOne).toHaveBeenCalledWith('1');
  });
  
  it('delega findHistorial con el id', async () => {
    await controller.findHistorial('1');
    expect(mockService.findHistorial).toHaveBeenCalledWith('1');
  });

  it('delega create con el dto', async () => {
    const dto: any = { titulo: 't', descripcion: 'd', categoriaId: 'c', usuarioReportaId: 'u', ubicacion: {} };
    await controller.create(dto);
    expect(mockService.create).toHaveBeenCalledWith(dto);
  });

  it('delega updatePrioridad con el id y el dto', async () => {
    await controller.updatePrioridad('incidente-1', { nivelPrioridad: 4 });
    expect(mockService.updatePrioridad).toHaveBeenCalledWith('incidente-1', {
      nivelPrioridad: 4,
    });
  });

  it('restringe updatePrioridad al rol Administrador', () => {
    const reflector = new Reflector();

    expect(
      reflector.getAllAndOverride(ROLES_KEY, [
        IncidentesController.prototype.updatePrioridad,
        IncidentesController,
      ]),
    ).toEqual([Role.ADMIN]);
  });

  it('delega updateEstado con el id, el dto y el usuario autenticado', async () => {
    const dto: any = {
      estado: 'En revisión',
      observacion: 'Inicio de evaluacion',
    };

    await controller.updateEstado('incidente-1', dto, {
      sub: 'usuario-admin',
      roles: ['ADMIN'],
    });

    expect(mockService.updateEstado).toHaveBeenCalledWith(
      'incidente-1',
      dto,
      'usuario-admin',
    );
  });

  it('restringe updateEstado al rol Administrador', () => {
    const reflector = new Reflector();

    expect(
      reflector.getAllAndOverride(ROLES_KEY, [
        IncidentesController.prototype.updateEstado,
        IncidentesController,
      ]),
    ).toEqual([Role.ADMIN]);
  });
});
