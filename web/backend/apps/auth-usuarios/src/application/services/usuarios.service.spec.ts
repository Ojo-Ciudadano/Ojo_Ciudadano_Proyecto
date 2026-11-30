import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { USUARIOS_REPOSITORY } from '../ports/usuarios.repository.port';
import { Role } from '../../domain/roles/role.enum';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  let service: UsuariosService;
  let module: TestingModule;

  const usuariosRepository = {
    buscarPorCorreo: jest.fn(),
    buscarPorCorreoConRoles: jest.fn(),
    crear: jest.fn(),
    buscarPorIdConRoles: jest.fn(),
    listar: jest.fn(),
    obtenerPerfil: jest.fn(),
    buscarOCrearRol: jest.fn(),
    asignarRol: jest.fn(),
    transaccion: jest.fn(),
  };

  beforeEach(async () => {
    Object.values(usuariosRepository).forEach((mock) => mock.mockReset());

    module = await Test.createTestingModule({
      providers: [
        UsuariosService,
        {
          provide: USUARIOS_REPOSITORY,
          useValue: usuariosRepository,
        },
      ],
    }).compile();

    service = module.get(UsuariosService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('crea el usuario y asigna el rol CIUDADANO por defecto', async () => {
      const usuario = {
        id: 'usuario-1',
        nombre: 'Juan',
        email: 'juan@ejemplo.com',
        passwordHash: 'hash',
        telefono: null,
        fechaRegistro: new Date('2026-10-01'),
      };
      usuariosRepository.crear.mockResolvedValue(usuario);
      usuariosRepository.buscarOCrearRol.mockResolvedValue({
        id: 'rol-ciudadano',
        nombre: Role.CIUDADANO,
      });

      await expect(
        service.create({
          nombre: usuario.nombre,
          email: usuario.email,
          passwordHash: usuario.passwordHash,
        }),
      ).resolves.toEqual(usuario);

      expect(usuariosRepository.crear).toHaveBeenCalledWith({
        nombre: usuario.nombre,
        email: usuario.email,
        passwordHash: usuario.passwordHash,
      });
      expect(usuariosRepository.buscarOCrearRol).toHaveBeenCalledWith(
        Role.CIUDADANO,
      );
      expect(usuariosRepository.asignarRol).toHaveBeenCalledWith(
        usuario.id,
        'rol-ciudadano',
      );
    });
  });

  describe('listarUsuarios', () => {
    it('devuelve usuarios paginados sin información sensible', async () => {
      const usuarios = [
        {
          id: '1',
          nombre: 'Administrador',
          email: 'admin@ejemplo.com',
          telefono: null,
          fechaRegistro: new Date('2026-10-01'),
          roles: [Role.ADMIN],
        },
      ];
      usuariosRepository.listar.mockResolvedValue({ usuarios, total: 1 });

      const resultado = await service.listarUsuarios({
        page: 1,
        limit: 10,
      });

      expect(usuariosRepository.listar).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        rol: undefined,
      });
      expect(resultado.data).toEqual(usuarios);
      expect(resultado.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
      expect(resultado.data[0]).not.toHaveProperty('passwordHash');
    });

    it('aplica el filtro ADMIN y calcula la paginación', async () => {
      usuariosRepository.listar.mockResolvedValue({ usuarios: [], total: 5 });

      const resultado = await service.listarUsuarios({
        page: 2,
        limit: 2,
        rol: Role.ADMIN,
      });

      expect(usuariosRepository.listar).toHaveBeenCalledWith({
        skip: 2,
        take: 2,
        rol: Role.ADMIN,
      });
      expect(resultado.meta).toEqual({
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
      });
    });

    it('aplica el filtro CIUDADANO', async () => {
      usuariosRepository.listar.mockResolvedValue({ usuarios: [], total: 2 });

      await service.listarUsuarios({
        page: 1,
        limit: 10,
        rol: Role.CIUDADANO,
      });

      expect(usuariosRepository.listar).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        rol: Role.CIUDADANO,
      });
    });

    it('devuelve una lista vacía cuando no hay resultados', async () => {
      usuariosRepository.listar.mockResolvedValue({ usuarios: [], total: 0 });

      const resultado = await service.listarUsuarios({
        page: 1,
        limit: 10,
      });

      expect(resultado.data).toEqual([]);
      expect(resultado.meta).toEqual({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
      });
    });
  });

  describe('obtenerMiPerfil', () => {
    const fechaRegistro = new Date('2026-10-01');

    it('devuelve el perfil de un CIUDADANO sin información sensible', async () => {
      const perfil = {
        id: 'usuario-1',
        nombre: 'Juan Pérez',
        email: 'juan@ejemplo.com',
        telefono: '912345678',
        fechaRegistro,
        roles: [Role.CIUDADANO],
      };
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfil);

      const resultado = await service.obtenerMiPerfil('usuario-1');

      expect(usuariosRepository.obtenerPerfil).toHaveBeenCalledWith(
        'usuario-1',
      );
      expect(resultado).toEqual(perfil);
      expect(resultado).not.toHaveProperty('passwordHash');
    });

    it('devuelve el perfil de un ADMIN', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue({
        id: 'usuario-admin',
        nombre: 'Administrador',
        email: 'admin@ejemplo.com',
        telefono: null,
        fechaRegistro,
        roles: [Role.ADMIN],
      });

      const resultado = await service.obtenerMiPerfil('usuario-admin');

      expect(resultado.roles).toEqual([Role.ADMIN]);
      expect(resultado.id).toBe('usuario-admin');
      expect(resultado).not.toHaveProperty('passwordHash');
    });

    it('devuelve 404 cuando el usuario no existe', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue(null);

      await expect(
        service.obtenerMiPerfil('usuario-inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('actualizarRolUsuario', () => {
    const usuarioAdmin = {
      id: 'usuario-admin',
      nombre: 'Administrador',
      email: 'admin@ejemplo.com',
      passwordHash: 'hash',
      telefono: null,
      fechaRegistro: new Date('2026-10-01'),
      roles: [
        {
          usuarioId: 'usuario-admin',
          rolId: 'rol-admin',
          rol: { id: 'rol-admin', nombre: Role.ADMIN },
        },
      ],
    };

    it('mantiene la transacción y reemplaza los roles del usuario', async () => {
      const transaccion = {
        buscarPorIdConRoles: jest.fn().mockResolvedValue(usuarioAdmin),
        buscarOCrearRol: jest.fn().mockResolvedValue({
          id: 'rol-ciudadano',
          nombre: Role.CIUDADANO,
        }),
        eliminarRoles: jest.fn(),
        asignarRol: jest.fn(),
      };
      usuariosRepository.transaccion.mockImplementation((operacion) =>
        operacion(transaccion),
      );

      await expect(
        service.actualizarRolUsuario(
          usuarioAdmin.id,
          Role.CIUDADANO,
          'otro-admin',
        ),
      ).resolves.toEqual({
        id: usuarioAdmin.id,
        roles: [Role.CIUDADANO],
      });

      expect(usuariosRepository.transaccion).toHaveBeenCalledTimes(1);
      expect(transaccion.eliminarRoles).toHaveBeenCalledWith(usuarioAdmin.id);
      expect(transaccion.asignarRol).toHaveBeenCalledWith(
        usuarioAdmin.id,
        'rol-ciudadano',
      );
    });

    it('impide que un administrador se quite su propio rol', async () => {
      const transaccion = {
        buscarPorIdConRoles: jest.fn().mockResolvedValue(usuarioAdmin),
        buscarOCrearRol: jest.fn(),
        eliminarRoles: jest.fn(),
        asignarRol: jest.fn(),
      };
      usuariosRepository.transaccion.mockImplementation((operacion) =>
        operacion(transaccion),
      );

      await expect(
        service.actualizarRolUsuario(
          usuarioAdmin.id,
          Role.CIUDADANO,
          usuarioAdmin.id,
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(transaccion.buscarOCrearRol).not.toHaveBeenCalled();
      expect(transaccion.eliminarRoles).not.toHaveBeenCalled();
      expect(transaccion.asignarRol).not.toHaveBeenCalled();
    });

    it('devuelve 404 cuando el usuario no existe', async () => {
      const transaccion = {
        buscarPorIdConRoles: jest.fn().mockResolvedValue(null),
        buscarOCrearRol: jest.fn(),
        eliminarRoles: jest.fn(),
        asignarRol: jest.fn(),
      };
      usuariosRepository.transaccion.mockImplementation((operacion) =>
        operacion(transaccion),
      );

      await expect(
        service.actualizarRolUsuario(
          'usuario-inexistente',
          Role.ADMIN,
          'admin',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
