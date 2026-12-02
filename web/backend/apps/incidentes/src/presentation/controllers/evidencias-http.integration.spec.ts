import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { EvidenciasService } from '../../application/services/evidencias.service';
import { EvidenciasController } from './evidencias.controller';
import { PrismaService } from '../../infrastructure/persistence/prisma/prisma.service';
import { PrismaEvidenciasRepository } from '../../infrastructure/persistence/repositories/prisma-evidencias.repository';

describe('EvidenciasController HTTP integration', () => {
  let app: INestApplication<App>;
  const prisma = {
    incidente: { findUnique: jest.fn() },
    evidencia: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
  };
  const storage = {
    upload: jest.fn(),
    download: jest.fn(),
    remove: jest.fn(),
  };
  const jwtService = {
    verifyAsync: jest.fn(),
  };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EvidenciasController],
      providers: [
        {
          provide: JwtService,
          useValue: jwtService,
        },
        {
          provide: EvidenciasService,
          useValue: new EvidenciasService(
            new PrismaEvidenciasRepository(prisma as unknown as PrismaService),
            storage as any,
          ),
        },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      roles: ['CIUDADANO'],
    });
    prisma.incidente.findUnique.mockResolvedValue({ id: 'inc-1' });
    prisma.evidencia.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        ...data,
        fechaCreacion: new Date('2026-11-29T00:00:00.000Z'),
      }),
    );
    storage.upload.mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 401 when Authorization header is missing', async () => {
    await request(app.getHttpServer())
      .get('/incidentes/inc-1/evidencias')
      .expect(401);
  });

  it('returns 201 for one valid evidence file', async () => {
    const response = await request(app.getHttpServer())
      .post('/incidentes/inc-1/evidencias')
      .set('Authorization', 'Bearer token-valido')
      .attach('archivo', Buffer.from('photo'), {
        filename: 'photo.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      incidenteId: 'inc-1',
      tipoMime: 'image/jpeg',
      tamanoArchivo: 5,
    });
  });

  it('returns 400 when no file is attached', async () => {
    await request(app.getHttpServer())
      .post('/incidentes/inc-1/evidencias')
      .set('Authorization', 'Bearer token-valido')
      .field('campo', 'valor')
      .expect(400);
  });

  it('returns 400 when multiple files are attached', async () => {
    await request(app.getHttpServer())
      .post('/incidentes/inc-1/evidencias')
      .set('Authorization', 'Bearer token-valido')
      .attach('archivo', Buffer.from('one'), {
        filename: 'one.jpg',
        contentType: 'image/jpeg',
      })
      .attach('archivo', Buffer.from('two'), {
        filename: 'two.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
  });

  it('returns 404 when an evidence file does not belong to the requested incident', async () => {
    prisma.evidencia.findUnique.mockResolvedValue({
      id: 'ev-1',
      incidenteId: 'inc-otro',
      claveArchivo: 'key',
      tipoMime: 'image/jpeg',
    });

    await request(app.getHttpServer())
      .get('/incidentes/inc-1/evidencias/ev-1/archivo')
      .set('Authorization', 'Bearer token-valido')
      .expect(404);
    expect(storage.download).not.toHaveBeenCalled();
  });
});
