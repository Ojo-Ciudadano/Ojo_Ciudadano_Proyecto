/// <reference types="jest" />
import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { HTTP_PROXY_PORT } from '../../application/ports/http-proxy.port';
import { ProxyService } from '../../application/services/proxy.service';
import { FetchHttpProxyClient } from '../../infrastructure/clients/fetch-http-proxy.client';
import { JwtAuthGuard } from '../../infrastructure/security/jwt-auth.guard';
import { RolesGuard } from '../../infrastructure/security/roles.guard';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ProxyController } from './proxy.controller';

describe('ProxyController - API de perfil, contraseña y avatar (#325)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let fetchSpy: jest.SpyInstance;

  const JWT_SECRET = 'test-secret-perfil-325';

  beforeEach(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.AUTH_SERVICE_URL = 'http://auth-test:3001';

    fetchSpy = jest.spyOn(global, 'fetch');

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [ProxyController],
      providers: [
        ProxyService,
        { provide: HTTP_PROXY_PORT, useClass: FetchHttpProxyClient },
        JwtAuthGuard,
        RolesGuard,
      ],
    }).compile();

    jwtService = moduleRef.get(JwtService);
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterEach(async () => {
    fetchSpy.mockRestore();
    await app?.close();
  });

  async function crearToken(): Promise<string> {
    return jwtService.signAsync({
      sub: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12',
      email: 'camila.soto@ojociudadano.cl',
      roles: ['CIUDADANO'],
    });
  }

  it.each([
    ['PATCH', '/api/v1/usuarios/me'],
    ['PATCH', '/api/v1/usuarios/me/password'],
    ['POST', '/api/v1/usuarios/me/avatar'],
    ['GET', '/api/v1/usuarios/me/avatar'],
  ])(
    'rechaza con 401 sin token antes de contactar a auth-usuarios: %s %s',
    async (method, path) => {
      const req =
        method === 'PATCH'
          ? request(app.getHttpServer()).patch(path).send({})
          : method === 'POST'
            ? request(app.getHttpServer()).post(path)
            : request(app.getHttpServer()).get(path);

      const res = await req.expect(401);
      expect(res.body.statusCode).toBe(401);
      expect(fetchSpy).not.toHaveBeenCalled();
    },
  );

  it('reenvía PATCH /api/v1/usuarios/me autenticado hacia auth-usuarios y conserva la respuesta', async () => {
    const token = await crearToken();
    const perfilActualizado = {
      id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12',
      nombre: 'Camila Soto Actualizada',
      email: 'camila.soto@ojociudadano.cl',
      telefono: '+56987654321',
      fechaRegistro: '2026-10-15T12:00:00.000Z',
      roles: ['CIUDADANO'],
    };

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(perfilActualizado), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await request(app.getHttpServer())
      .patch('/api/v1/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Camila Soto Actualizada', telefono: '+56987654321' })
      .expect(200);

    expect(res.body).toEqual(perfilActualizado);
    expect(res.body).not.toHaveProperty('passwordHash');
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://auth-test:3001/usuarios/me',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          nombre: 'Camila Soto Actualizada',
          telefono: '+56987654321',
        }),
      }),
    );
  });

  it('reenvía PATCH /api/v1/usuarios/me/password y propaga errores 400 de contraseña actual incorrecta', async () => {
    const token = await crearToken();
    const errorPayload = {
      statusCode: 400,
      timestamp: '2026-11-30T04:00:00.000Z',
      path: '/usuarios/me/password',
      error: 'Bad Request',
      message: 'La contraseña actual es incorrecta.',
    };

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(errorPayload), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await request(app.getHttpServer())
      .patch('/api/v1/usuarios/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ passwordActual: 'Erronea123!', nuevaPassword: 'NuevaClave456!' })
      .expect(400);

    expect(res.body).toEqual(errorPayload);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://auth-test:3001/usuarios/me/password',
      expect.objectContaining({ method: 'PATCH' }),
    );
  });

  it('reenvía POST /api/v1/usuarios/me/avatar multipart hacia auth-usuarios', async () => {
    const token = await crearToken();
    const avatarResponse = {
      avatar: '/usuarios/me/avatar',
      tipoMime: 'image/png',
      tamanoArchivo: 16,
    };

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify(avatarResponse), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await request(app.getHttpServer())
      .post('/api/v1/usuarios/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('avatar', Buffer.from('fake-png-content'), {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(200);

    expect(res.body).toEqual(avatarResponse);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://auth-test:3001/usuarios/me/avatar',
      expect.objectContaining({
        method: 'POST',
        body: expect.any(Uint8Array),
      }),
    );
  });

  it('reenvía GET /api/v1/usuarios/me/avatar conservando la imagen binaria y cabeceras', async () => {
    const token = await crearToken();
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

    fetchSpy.mockResolvedValueOnce(
      new Response(pngBytes, {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'content-length': String(pngBytes.length),
          'cache-control': 'private, no-cache',
          'x-content-type-options': 'nosniff',
          'content-security-policy': "default-src 'none'",
        },
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/usuarios/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe("default-src 'none'");
    expect(Buffer.from(res.body)).toEqual(pngBytes);
  });
});
