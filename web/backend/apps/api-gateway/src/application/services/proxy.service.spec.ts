import { Test, TestingModule } from '@nestjs/testing';
import { HTTP_PROXY_PORT } from '../ports/http-proxy.port';
import { FetchHttpProxyClient } from '../../infrastructure/clients/fetch-http-proxy.client';
import { MAX_PROXY_PAYLOAD_BYTES, ProxyService } from './proxy.service';
import type { ProxyRequest } from './proxy.service';

describe('ProxyService', () => {
  let service: ProxyService;
  const originalFetch = global.fetch;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FetchHttpProxyClient,
        {
          provide: HTTP_PROXY_PORT,
          useExisting: FetchHttpProxyClient,
        },
        ProxyService,
      ],
    }).compile();

    service = module.get<ProxyService>(ProxyService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('getServiceUrl', () => {
    it('debe resolver URL para auth, usuarios y roles', () => {
      expect(service.getServiceUrl('auth')).toContain('3001');
      expect(service.getServiceUrl('usuarios')).toContain('3001');
      expect(service.getServiceUrl('roles')).toContain('3001');
    });

    it('debe resolver URL para incidentes, categorias y evidencias', () => {
      expect(service.getServiceUrl('incidentes')).toContain('3002');
      expect(service.getServiceUrl('categorias')).toContain('3002');
      expect(service.getServiceUrl('evidencias')).toContain('3002');
    });

    it('debe resolver URL para notificaciones', () => {
      expect(service.getServiceUrl('notificaciones')).toContain('3003');
    });

    it('debe retornar null para prefijos no reconocidos', () => {
      expect(service.getServiceUrl('desconocido')).toBeNull();
    });
  });

  describe('forward', () => {
    it('debe retornar 404 si la ruta no tiene microservicio configurado', async () => {
      const response = await service.forward({
        path: '/api/v1/inexistente',
        method: 'GET',
      });

      expect(response.status).toBe(404);
      expect(response.body).toEqual(
        expect.objectContaining({
          statusCode: 404,
          error: 'Not Found',
        }),
      );
    });

    it('debe reenviar una peticion GET exitosa y retornar JSON', async () => {
      const mockData = [{ id: '1', titulo: 'Bache' }];
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: jest.fn().mockResolvedValue(mockData),
      });

      const response = await service.forward({
        path: '/api/v1/incidentes',
        method: 'GET',
        headers: { authorization: 'Bearer token-test' },
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3002/incidentes',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            authorization: 'Bearer token-test',
          }),
        }),
      );
      expect(response).toMatchObject({
        status: 200,
        body: mockData,
      });
    });

    it('debe reenviar una peticion POST con body serializado', async () => {
      const mockCreated = { id: 'uuid-123', titulo: 'Bache reparado' };
      global.fetch = jest.fn().mockResolvedValue({
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: jest.fn().mockResolvedValue(mockCreated),
      });

      const response = await service.forward({
        path: '/api/v1/incidentes',
        method: 'POST',
        body: { titulo: 'Bache reparado' },
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3002/incidentes',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ titulo: 'Bache reparado' }),
        }),
      );
      expect(response).toMatchObject({
        status: 201,
        body: mockCreated,
      });
    });

    it('debe reenviar una subida multipart/form-data preservando el cuerpo binario (#86)', async () => {
      const mockEvidencia = {
        id: 'ev-1',
        incidenteId: 'inc-1',
        tipoMime: 'image/jpeg',
        tamanoArchivo: 12,
        url: '/evidencias/ev-1/archivo',
      };
      global.fetch = jest.fn().mockResolvedValue({
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: jest.fn().mockResolvedValue(mockEvidencia),
      });

      const rawMultipart = Buffer.from('--boundary\r\ncontent\r\n--boundary--');
      await service.forward({
        path: '/api/v1/incidentes/inc-1/evidencias',
        method: 'POST',
        headers: {
          'content-type': 'multipart/form-data; boundary=boundary',
          authorization: 'Bearer token-test',
        },
        body: rawMultipart,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3002/incidentes/inc-1/evidencias',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'content-type': 'multipart/form-data; boundary=boundary',
          }),
          body: new Uint8Array(rawMultipart),
        }),
      );
    });

    it('debe retornar una respuesta binaria con sus headers (#86)', async () => {
      const imageBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        headers: new Headers({
          'content-type': 'image/jpeg',
          'content-length': imageBytes.length.toString(),
          'cache-control': 'private, max-age=3600',
        }),
        arrayBuffer: jest.fn().mockResolvedValue(
          imageBytes.buffer.slice(
            imageBytes.byteOffset,
            imageBytes.byteOffset + imageBytes.byteLength,
          ),
        ),
      });

      const response = await service.forward({
        path: '/api/v1/evidencias/ev-1/archivo',
        method: 'GET',
      });

      expect(response.status).toBe(200);
      expect(response.contentType).toBe('image/jpeg');
      expect(response.headers).toEqual({
        'Content-Type': 'image/jpeg',
        'Content-Length': imageBytes.length.toString(),
        'Cache-Control': 'private, max-age=3600',
      });
      expect(response.body).toEqual(imageBytes);
    });

    it('debe responder 413 si el payload binario excede 12 MB (#86)', async () => {
      const request: ProxyRequest = {
        path: '/api/v1/incidentes/inc-1/evidencias',
        headers: { 'content-type': 'multipart/form-data; boundary=x' },
        method: 'POST',
        body: Buffer.alloc(MAX_PROXY_PAYLOAD_BYTES + 1),
      };

      const response = await service.forward(request);

      expect(response.status).toBe(413);
      expect(response.body).toEqual(
        expect.objectContaining({
          statusCode: 413,
          error: 'Payload Too Large',
        }),
      );
    });

    it('debe responder 413 si el controlador marca el stream como excedido', async () => {
      const fetchMock = jest.fn();
      global.fetch = fetchMock;

      const response = await service.forward({
        path: '/api/v1/incidentes/inc-1/evidencias',
        method: 'POST',
        payloadTooLarge: true,
      });

      expect(response.status).toBe(413);
      expect(response.body).toEqual(
        expect.objectContaining({
          statusCode: 413,
          error: 'Payload Too Large',
        }),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('debe responder 503 si el microservicio destino falla', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Connection refused'));

      const response = await service.forward({
        path: '/api/v1/incidentes',
        method: 'GET',
      });

      expect(response.status).toBe(503);
      expect(response.body).toEqual(
        expect.objectContaining({
          statusCode: 503,
          error: 'Service Unavailable',
        }),
      );
    });
  });
});
