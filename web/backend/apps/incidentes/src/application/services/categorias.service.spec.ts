import { Test, TestingModule } from '@nestjs/testing';
import { CategoriasService } from './categorias.service';
import { PrismaService } from '../../infrastructure/persistence/prisma/prisma.service';
import { CATEGORIAS_REPOSITORY } from '../ports/categorias.repository.port';
import { PrismaCategoriasRepository } from '../../infrastructure/persistence/repositories/prisma-categorias.repository';

describe('CategoriasService', () => {
  let service: CategoriasService;
  const mockPrisma = {
    categoria: { findMany: jest.fn().mockResolvedValue([]) },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriasService,
        PrismaCategoriasRepository,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: CATEGORIAS_REPOSITORY,
          useExisting: PrismaCategoriasRepository,
        },
      ],
    }).compile();

    service = module.get<CategoriasService>(CategoriasService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('retorna categorias ordenadas por nombre', async () => {
    await service.findAll();
    expect(mockPrisma.categoria.findMany).toHaveBeenCalledWith({
      orderBy: { nombre: 'asc' },
    });
  });
});
