import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let usuariosService: any;
  let passwordHasher: any;
  let accessTokenGenerator: any;

  const usuario = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    nombre: 'Admin',
    email: 'admin@ojociudadano.cl',
    passwordHash: 'hash-seguro',
    telefono: null,
    fechaRegistro: new Date('2026-10-01'),
    roles: [
      {
        usuarioId: '550e8400-e29b-41d4-a716-446655440001',
        rolId: 'role-admin',
        rol: { id: 'role-admin', nombre: 'ADMIN' },
      },
    ],
  };

  beforeEach(() => {
    usuariosService = {
      findByEmail: jest.fn<any>(),
      findByEmailConRoles: jest.fn<any>(),
      create: jest.fn<any>(),
    };
    passwordHasher = {
      hash: jest.fn<any>(),
      verify: jest.fn<any>(),
    };
    accessTokenGenerator = {
      generate: jest.fn<any>(),
    };

    service = new AuthService(
      usuariosService,
      passwordHasher,
      accessTokenGenerator,
    );
  });

  describe('register', () => {
    it('crea el usuario con contraseña cifrada y no devuelve el hash', async () => {
      usuariosService.findByEmail.mockResolvedValue(null);
      passwordHasher.hash.mockResolvedValue('hash-cifrado');
      usuariosService.create.mockResolvedValue({
        ...usuario,
        passwordHash: 'hash-cifrado',
      });

      const resultado = await service.register({
        nombre: 'Admin',
        email: usuario.email,
        password: 'password-seguro',
      });

      expect(passwordHasher.hash).toHaveBeenCalledWith('password-seguro');
      expect(usuariosService.create).toHaveBeenCalledWith({
        nombre: 'Admin',
        email: usuario.email,
        passwordHash: 'hash-cifrado',
        telefono: undefined,
      });
      expect(resultado).not.toHaveProperty('passwordHash');
    });

    it('rechaza el correo duplicado antes de cifrar la contraseña', async () => {
      usuariosService.findByEmail.mockResolvedValue(usuario);

      await expect(
        service.register({
          nombre: 'Admin',
          email: usuario.email,
          password: 'password-seguro',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(passwordHasher.hash).not.toHaveBeenCalled();
      expect(usuariosService.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('emite el token y conserva la respuesta para credenciales correctas', async () => {
      usuariosService.findByEmailConRoles.mockResolvedValue(usuario);
      passwordHasher.verify.mockResolvedValue(true);
      accessTokenGenerator.generate.mockResolvedValue('jwt-firmado');

      const result = await service.login({
        email: usuario.email,
        password: 'password-seguro',
      });

      expect(passwordHasher.verify).toHaveBeenCalledWith(
        'password-seguro',
        usuario.passwordHash,
      );
      expect(accessTokenGenerator.generate).toHaveBeenCalledWith({
        sub: usuario.id,
        email: usuario.email,
        roles: ['ADMIN'],
      });
      expect(result).toEqual({
        access_token: 'jwt-firmado',
        token_type: 'Bearer',
        usuario: {
          id: usuario.id,
          nombre: usuario.nombre,
          email: usuario.email,
          roles: ['ADMIN'],
        },
      });
    });

    it('rechaza un correo inexistente', async () => {
      usuariosService.findByEmailConRoles.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'nadie@example.cl',
          password: 'password-seguro',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rechaza una contraseña incorrecta', async () => {
      usuariosService.findByEmailConRoles.mockResolvedValue(usuario);
      passwordHasher.verify.mockResolvedValue(false);

      await expect(
        service.login({
          email: usuario.email,
          password: 'incorrecta',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(accessTokenGenerator.generate).not.toHaveBeenCalled();
    });
  });
});
