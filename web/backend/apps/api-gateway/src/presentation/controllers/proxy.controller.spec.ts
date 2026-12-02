import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ProxyController } from './proxy.controller';
import {
  MAX_PROXY_PAYLOAD_BYTES,
  ProxyService,
} from '../../application/services/proxy.service';
import type { Request, Response } from 'express';
import type { ProxyRequest } from '../../application/services/proxy.service';

describe('ProxyController', () => {
  let controller: ProxyController;
  let service: ProxyService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProxyController],
      providers: [
        {
          provide: ProxyService,
          useValue: {
            forward: jest.fn().mockResolvedValue({
              status: 200,
              contentType: 'application/json',
              body: {},
            }),
          },
        },
        {
          provide: JwtService,
          useValue: {
            verifyAsync: jest.fn().mockResolvedValue({
              sub: '123',
            }),
          },
        },
      ],
    }).compile();

    controller = module.get<ProxyController>(ProxyController);
    service = module.get<ProxyService>(ProxyService);
  });

  it('debe estar definido', () => {
    expect(controller).toBeDefined();
  });

  function createRequest(): Request {
    return {
      method: 'GET',
      path: '/api/v1/auth/login',
      query: {},
      headers: {},
      body: undefined,
    } as Request;
  }

  function createResponse(): Response {
    return {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      send: jest.fn(),
      setHeader: jest.fn(),
    } as unknown as Response;
  }

  function expectForwarded(req: Request): void {
    const expected: ProxyRequest = {
      method: req.method,
      path: req.path,
      query: req.query,
      headers: req.headers,
      body: req.body,
    };
    expect(service.forward).toHaveBeenCalledWith(expected);
  }

  it('handleAuthProxy debe delegar en proxyService.forward', async () => {
    const req = createRequest();
    const res = createResponse();

    await controller.handleAuthProxy(req, res);

    expectForwarded(req);
  });

  it('handleIncidentesProxy debe delegar en proxyService.forward', async () => {
    const req = createRequest();
    const res = createResponse();

    await controller.handleIncidentesProxy(req, res);

    expectForwarded(req);
  });

  it('debe señalar al servicio un stream que supera el límite sin crear un buffer centinela', async () => {
    const req = {
      ...createRequest(),
      method: 'POST',
      path: '/api/v1/incidentes/inc-1/evidencias',
      headers: {
        'content-type': 'multipart/form-data; boundary=test',
      },
      async *[Symbol.asyncIterator]() {
        yield Buffer.alloc(MAX_PROXY_PAYLOAD_BYTES);
        yield Buffer.from('x');
      },
    } as Request;
    const res = createResponse();

    await controller.handleIncidentesProxy(req, res);

    expect(service.forward).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: req.path,
        body: undefined,
        payloadTooLarge: true,
      }),
    );
  });

  it('handleIncidentesEstadoProxy debe delegar en proxyService.forward', async () => {
    const req = createRequest();
    const res = createResponse();

    await controller.handleIncidentesEstadoProxy(req, res);

    expectForwarded(req);
  });

  it('handleIncidentesPrioridadProxy debe delegar en proxyService.forward', async () => {
    const req = createRequest();
    const res = createResponse();

    await controller.handleIncidentesPrioridadProxy(req, res);

    expectForwarded(req);
  });

  // Issue #114: consultar notificaciones del usuario autenticado
  it('handleMisNotificacionesProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'GET',
      path: '/api/v1/notificaciones',
      headers: {
        authorization: 'Bearer token-de-prueba',
      },
    } as Request;

    const res = createResponse();

    await controller.handleMisNotificacionesProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  it('no expone un wildcard público de notificaciones (POST /api/v1/notificaciones cerrado en Gateway)', () => {
    expect(
      (controller as unknown as Record<string, unknown>)
        .handleNotificacionesProxy,
    ).toBeUndefined();
  });

  // Issue #327: marcar notificaciones como leídas
  it('handleMarcarTodasLeidasProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'PATCH',
      path: '/api/v1/notificaciones/leidas',
      headers: { authorization: 'Bearer token-de-prueba' },
    } as Request;
    const res = createResponse();

    await controller.handleMarcarTodasLeidasProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  it('handleMarcarLeidaProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'PATCH',
      path: '/api/v1/notificaciones/30000000-0000-4000-8000-000000000001/leida',
      headers: { authorization: 'Bearer token-de-prueba' },
    } as Request;
    const res = createResponse();

    await controller.handleMarcarLeidaProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  // Issue #325: edición de perfil, contraseña y avatar del usuario autenticado
  it('handleActualizarMiPerfilProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'PATCH',
      path: '/api/v1/usuarios/me',
      headers: { authorization: 'Bearer token-de-prueba' },
      body: { nombre: 'Camila Soto', telefono: '+56987654321' },
    } as Request;
    const res = createResponse();

    await controller.handleActualizarMiPerfilProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  it('handleCambiarMiPasswordProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'PATCH',
      path: '/api/v1/usuarios/me/password',
      headers: { authorization: 'Bearer token-de-prueba' },
      body: { passwordActual: 'Actual123!', nuevaPassword: 'Nueva456!' },
    } as Request;
    const res = createResponse();

    await controller.handleCambiarMiPasswordProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  it('handleSubirMiAvatarProxy debe leer el stream multipart y delegar en proxyService.forward', async () => {
    const chunk = Buffer.from('--boundary\r\nContent-Disposition: form-data; name="avatar"\r\n\r\nimg\r\n--boundary--');
    const req = {
      ...createRequest(),
      method: 'POST',
      path: '/api/v1/usuarios/me/avatar',
      headers: {
        authorization: 'Bearer token-de-prueba',
        'content-type': 'multipart/form-data; boundary=boundary',
      },
      async *[Symbol.asyncIterator]() {
        yield chunk;
      },
    } as Request;
    const res = createResponse();

    await controller.handleSubirMiAvatarProxy(req, res);

    expect(service.forward).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: '/api/v1/usuarios/me/avatar',
        body: chunk,
      }),
    );
  });

  it('handleObtenerMiAvatarProxy debe delegar en proxyService.forward', async () => {
    const req = {
      method: 'GET',
      path: '/api/v1/usuarios/me/avatar',
      headers: { authorization: 'Bearer token-de-prueba' },
    } as Request;
    const res = createResponse();

    await controller.handleObtenerMiAvatarProxy(req, res);

    expectForwarded(req);
    expect(service.forward).toHaveBeenCalledTimes(1);
  });

  it('handleRutaInternaUsuariosBloqueada debe rechazar con 404 sin reenviar al microservicio', () => {
    expect(() => controller.handleRutaInternaUsuariosBloqueada()).toThrow(
      NotFoundException,
    );
    expect(service.forward).not.toHaveBeenCalled();
  });
});
