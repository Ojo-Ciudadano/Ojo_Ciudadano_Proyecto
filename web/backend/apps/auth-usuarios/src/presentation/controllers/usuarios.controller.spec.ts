import { StreamableFile } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from '../../application/services/usuarios.service';
import type { Request, Response } from 'express';

describe('UsuariosController', () => {
  let controller: UsuariosController;

  const mockUsuariosService = {
    listarUsuarios: jest.fn(),
    obtenerMiPerfil: jest.fn(),
    actualizarMiPerfil: jest.fn(),
    cambiarMiPassword: jest.fn(),
    extraerArchivoAvatar: jest.fn(),
    subirMiAvatar: jest.fn(),
    obtenerMiAvatar: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsuariosController],
      providers: [
        {
          provide: UsuariosService,
          useValue: mockUsuariosService,
        },
      ],
    }).compile();

    controller = module.get<UsuariosController>(UsuariosController);
    jest.clearAllMocks();
  });

  // Prueba original
  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // Pruebas del perfil autenticado (Issue #118)
  describe('obtenerMiPerfil', () => {
    it('debe utilizar el identificador del usuario autenticado', async () => {
      const request = {
        user: {
          userId: 'usuario-1',
        },
      } as Request & { user: { userId: string } };

      const perfil = {
        id: 'usuario-1',
        nombre: 'Juan Pérez',
        email: 'juan@ejemplo.com',
        telefono: null,
        fechaRegistro: new Date('2026-10-01'),
        roles: ['CIUDADANO'],
      };

      mockUsuariosService.obtenerMiPerfil.mockResolvedValueOnce(perfil);

      const resultado = await controller.obtenerMiPerfil(request);

      expect(mockUsuariosService.obtenerMiPerfil).toHaveBeenCalledWith(
        'usuario-1',
      );

      expect(resultado).toEqual(perfil);
    });

    it('debe consultar el perfil correspondiente a cada sesión', async () => {
      const requestAdmin = {
        user: {
          userId: 'admin-1',
        },
      } as Request & { user: { userId: string } };

      const requestCiudadano = {
        user: {
          userId: 'ciudadano-1',
        },
      } as Request & { user: { userId: string } };

      mockUsuariosService.obtenerMiPerfil
        .mockResolvedValueOnce({
          id: 'admin-1',
          roles: ['ADMIN'],
        })
        .mockResolvedValueOnce({
          id: 'ciudadano-1',
          roles: ['CIUDADANO'],
        });

      const perfilAdmin = await controller.obtenerMiPerfil(requestAdmin);
      const perfilCiudadano = await controller.obtenerMiPerfil(requestCiudadano);

      expect(perfilAdmin.id).toBe('admin-1');
      expect(perfilCiudadano.id).toBe('ciudadano-1');

      expect(mockUsuariosService.obtenerMiPerfil).toHaveBeenNthCalledWith(
        1,
        'admin-1',
      );

      expect(mockUsuariosService.obtenerMiPerfil).toHaveBeenNthCalledWith(
        2,
        'ciudadano-1',
      );
    });
  });

  describe('operaciones de edición de perfil, contraseña y avatar (#325)', () => {
    const request = {
      user: {
        userId: 'usuario-1',
      },
    } as Request & { user: { userId: string } };

    it('actualizarMiPerfil delega con el userId del token JWT', async () => {
      const actualizado = {
        id: 'usuario-1',
        nombre: 'Camila Actualizada',
        email: 'camila@ejemplo.com',
        telefono: '+56987654321',
        fechaRegistro: new Date('2026-10-01'),
        roles: ['CIUDADANO'],
      };
      mockUsuariosService.actualizarMiPerfil.mockResolvedValueOnce(actualizado);

      const resultado = await controller.actualizarMiPerfil(request, {
        nombre: 'Camila Actualizada',
        telefono: '+56987654321',
      });

      expect(mockUsuariosService.actualizarMiPerfil).toHaveBeenCalledWith(
        'usuario-1',
        { nombre: 'Camila Actualizada', telefono: '+56987654321' },
      );
      expect(resultado).toEqual(actualizado);
    });

    it('cambiarMiPassword delega con el userId del token JWT', async () => {
      mockUsuariosService.cambiarMiPassword.mockResolvedValueOnce({
        message: 'Contraseña actualizada correctamente.',
      });

      const resultado = await controller.cambiarMiPassword(request, {
        passwordActual: 'Actual123!',
        nuevaPassword: 'NuevaClave456!',
      });

      expect(mockUsuariosService.cambiarMiPassword).toHaveBeenCalledWith(
        'usuario-1',
        { passwordActual: 'Actual123!', nuevaPassword: 'NuevaClave456!' },
      );
      expect(resultado).toEqual({
        message: 'Contraseña actualizada correctamente.',
      });
    });

    it('subirMiAvatar extrae archivo único y delega con el userId del token JWT', async () => {
      const archivo = {
        mimetype: 'image/png',
        buffer: Buffer.from('png-bytes'),
      };
      mockUsuariosService.extraerArchivoAvatar.mockReturnValueOnce(archivo);
      mockUsuariosService.subirMiAvatar.mockResolvedValueOnce({
        avatar: '/usuarios/me/avatar',
        tipoMime: 'image/png',
        tamanoArchivo: 9,
      });

      const resultado = await controller.subirMiAvatar(request, [archivo]);

      expect(mockUsuariosService.extraerArchivoAvatar).toHaveBeenCalledWith([
        archivo,
      ]);
      expect(mockUsuariosService.subirMiAvatar).toHaveBeenCalledWith(
        'usuario-1',
        { archivo: archivo.buffer, tipoMime: 'image/png' },
      );
      expect(resultado.avatar).toBe('/usuarios/me/avatar');
    });

    it('obtenerMiAvatar configura cabeceras binarias y retorna StreamableFile', async () => {
      const bytes = Buffer.from('img-bytes');
      const res = {
        setHeader: jest.fn(),
      } as unknown as Response;
      mockUsuariosService.obtenerMiAvatar.mockResolvedValueOnce({
        archivo: bytes,
        tipoMime: 'image/jpeg',
      });

      const stream = await controller.obtenerMiAvatar(request, res);

      expect(mockUsuariosService.obtenerMiAvatar).toHaveBeenCalledWith(
        'usuario-1',
      );
      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'image/jpeg');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Length',
        String(bytes.length),
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Cache-Control',
        'private, no-cache',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'X-Content-Type-Options',
        'nosniff',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Security-Policy',
        "default-src 'none'",
      );
      expect(stream).toBeInstanceOf(StreamableFile);
    });
  });
});
