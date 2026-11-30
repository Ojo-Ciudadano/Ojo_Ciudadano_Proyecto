import { HttpException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  AUTH_UPSTREAM_PORT,
  AuthUpstreamResponseError,
  AuthUpstreamUnavailableError,
} from '../ports/auth-upstream.port';
import { AuthService } from './auth.service';

describe('AuthService (API Gateway)', () => {
  let service: AuthService;
  const authUpstream = {
    post: jest.fn(),
  };

  beforeEach(async () => {
    authUpstream.post.mockReset();

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: AUTH_UPSTREAM_PORT,
          useValue: authUpstream,
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('reenvía register y login al puerto AUTH_UPSTREAM_PORT', async () => {
    authUpstream.post.mockResolvedValueOnce({ id: 'u1' });
    await expect(
      service.register({
        nombre: 'Camila Soto',
        email: 'camila@ojociudadano.cl',
        password: 'ClaveFicticia123!',
      }),
    ).resolves.toEqual({ id: 'u1' });
    expect(authUpstream.post).toHaveBeenCalledWith('/auth/register', {
      nombre: 'Camila Soto',
      email: 'camila@ojociudadano.cl',
      password: 'ClaveFicticia123!',
    });

    authUpstream.post.mockResolvedValueOnce({ access_token: 'jwt' });
    await expect(
      service.login({
        email: 'camila@ojociudadano.cl',
        password: 'ClaveFicticia123!',
      }),
    ).resolves.toEqual({ access_token: 'jwt' });
    expect(authUpstream.post).toHaveBeenCalledWith('/auth/login', {
      email: 'camila@ojociudadano.cl',
      password: 'ClaveFicticia123!',
    });
  });

  it('propaga errores HTTP del upstream conservando status y cuerpo', async () => {
    authUpstream.post.mockRejectedValueOnce(
      new AuthUpstreamResponseError(409, {
        statusCode: 409,
        message: 'Ya existe una cuenta con ese correo',
      }),
    );

    try {
      await service.register({
        nombre: 'Camila Soto',
        email: 'camila@ojociudadano.cl',
        password: 'ClaveFicticia123!',
      });
      throw new Error('Debía lanzar HttpException');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(409);
      expect((error as HttpException).getResponse()).toEqual({
        statusCode: 409,
        message: 'Ya existe una cuenta con ese correo',
      });
    }
  });

  it('responde 502 cuando el upstream no está disponible', async () => {
    authUpstream.post.mockRejectedValueOnce(
      new AuthUpstreamUnavailableError('ECONNREFUSED'),
    );

    try {
      await service.login({
        email: 'camila@ojociudadano.cl',
        password: 'ClaveFicticia123!',
      });
      throw new Error('Debía lanzar HttpException');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(502);
    }
  });
});
