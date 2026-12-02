/// <reference types="jest" />
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AuthUsuariosClient } from '../../infrastructure/clients/auth-usuarios.client';
import { JwtAuthGuard } from '../../infrastructure/security/jwt-auth.guard';
import { RolesGuard } from '../../infrastructure/security/roles.guard';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { IncidentesController } from './incidentes.controller';
import { IncidentesService } from '../../application/services/incidentes.service';
import { PrismaService } from '../../infrastructure/persistence/prisma/prisma.service';
import { INCIDENTES_REPOSITORY } from '../../application/ports/incidentes.repository.port';
import { AUTH_USUARIOS_PORT } from '../../application/ports/auth-usuarios.port';
import { INCIDENTES_NOTIFICACIONES_PORT } from '../../application/ports/incidentes-notificaciones.port';
import { PrismaIncidentesRepository } from '../../infrastructure/persistence/repositories/prisma-incidentes.repository';

const JWT_SECRET = 'test-jwt-secret';
const USUARIO_ID = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12';
const ESTADO_ID = 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a14';
const CATEGORIA_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('IncidentesController - filtros de consulta (integracion)', () => {
  let app: INestApplication<App>;
  let token: string;
  const prisma = {
    incidente: {
      findMany: jest.fn(),
    },
  };

  const getIncidentes = (
    query: Record<string, string> = {},
    withToken = true,
  ) => {
    const peticion = request(app.getHttpServer())
      .get('/incidentes')
      .query(query);
    return withToken
      ? peticion.set('Authorization', `Bearer ${token}`)
      : peticion;
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const jwt = new JwtService({ secret: JWT_SECRET });
    token = jwt.sign({ sub: USUARIO_ID, roles: ['CIUDADANO'] });
    prisma.incidente.findMany.mockResolvedValue([]);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [IncidentesController],
      providers: [
        IncidentesService,
        { provide: PrismaService, useValue: prisma },
        PrismaIncidentesRepository,
        {
          provide: INCIDENTES_REPOSITORY,
          useExisting: PrismaIncidentesRepository,
        },
        {
          provide: AUTH_USUARIOS_PORT,
          useValue: { obtenerUsuarioConRoles: jest.fn(), listarIdsDestinatariosNotificacion: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: INCIDENTES_NOTIFICACIONES_PORT,
          useValue: {
            notificarCambioEstado: jest.fn(),
            notificarAsignacion: jest.fn(),
            notificarNuevoIncidente: jest.fn().mockResolvedValue(true),
          },
        },
        JwtAuthGuard,
        RolesGuard,
        { provide: AuthUsuariosClient, useValue: { obtenerUsuarioConRoles: jest.fn() } },
        { provide: JwtService, useValue: jwt },
        { provide: Reflector, useValue: new Reflector() },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('responde 401 sin autenticacion y no consulta incidentes', async () => {
    await getIncidentes({}, false).expect(401);
    expect(prisma.incidente.findMany).not.toHaveBeenCalled();
  });

  it('sin filtros conserva where undefined, orden y estructura de arreglo', async () => {
    const respuesta = await getIncidentes().expect(200);
    expect(respuesta.body).toEqual([]);
    const args = prisma.incidente.findMany.mock.calls[0][0];
    expect(args.where).toBeUndefined();
    expect(args.orderBy).toEqual({ fechaCreacion: 'desc' });
    expect(args.include).toEqual(
      expect.objectContaining({
        categoria: true,
        estado: true,
        ubicacion: true,
      }),
    );
  });

  it('filtra por estado', async () => {
    await getIncidentes({ estadoId: ESTADO_ID }).expect(200);
    expect(prisma.incidente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { estadoId: ESTADO_ID },
      }),
    );
  });

  it('filtra por categoria', async () => {
    await getIncidentes({ categoriaId: CATEGORIA_ID }).expect(200);
    expect(prisma.incidente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { categoriaId: CATEGORIA_ID },
      }),
    );
  });

  it('filtra por comuna sin distinguir mayusculas', async () => {
    await getIncidentes({ comuna: '  TEMUCO  ' }).expect(200);
    expect(prisma.incidente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ubicacion: {
            is: {
              comuna: { equals: 'TEMUCO', mode: 'insensitive' },
            },
          },
        },
      }),
    );
  });

  it('filtra por ciudad usando las comunas de su agrupación', async () => {
    await getIncidentes({ ciudad: '  temuco  ' }).expect(200);
    expect(prisma.incidente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ubicacion: {
            is: {
              comuna: {
                in: ['Temuco', 'Padre Las Casas'],
                mode: 'insensitive',
              },
            },
          },
        },
      }),
    );
  });

  it('devuelve [] sin consultar cuando la ciudad no esta en el catalogo', async () => {
    const respuesta = await getIncidentes({ ciudad: 'Ciudad Inexistente' }).expect(
      200,
    );
    expect(respuesta.body).toEqual([]);
    expect(prisma.incidente.findMany).not.toHaveBeenCalled();
  });

  it('devuelve [] sin consultar cuando ciudad y comuna son incompatibles', async () => {
    const respuesta = await getIncidentes({
      ciudad: 'Villarrica',
      comuna: 'Temuco',
    }).expect(200);
    expect(respuesta.body).toEqual([]);
    expect(prisma.incidente.findMany).not.toHaveBeenCalled();
  });

  it('combina filtros y usuarioReportaId mediante AND', async () => {
    await getIncidentes({
      usuarioReportaId: USUARIO_ID,
      estadoId: ESTADO_ID,
      categoriaId: CATEGORIA_ID,
      ciudad: 'Temuco',
      comuna: 'Temuco',
    }).expect(200);

    expect(prisma.incidente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          usuarioReportaId: USUARIO_ID,
          estadoId: ESTADO_ID,
          categoriaId: CATEGORIA_ID,
          ubicacion: {
            is: {
              comuna: { equals: 'Temuco', mode: 'insensitive' },
            },
          },
        },
      }),
    );
  });

  it('devuelve una coleccion vacia cuando no hay coincidencias', async () => {
    const respuesta = await getIncidentes({
      estadoId: ESTADO_ID,
      comuna: 'Sin coincidencias',
    }).expect(200);

    expect(respuesta.body).toEqual([]);
  });

  it.each([
    { estadoId: 'no-es-uuid' },
    { categoriaId: 'no-es-uuid' },
    { usuarioReportaId: 'no-es-uuid' },
    { ciudad: '   ' },
    { comuna: '   ' },
  ])(
    'responde 400 si un filtro tiene formato invalido: %o',
    async (query) => {
      await getIncidentes(query).expect(400);
      expect(prisma.incidente.findMany).not.toHaveBeenCalled();
    },
  );
});