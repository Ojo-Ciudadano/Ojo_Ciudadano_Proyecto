import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import {
  AVATARES_STORAGE,
  AvatarObjectNotFoundError,
} from '../ports/avatares-storage.port';
import { PASSWORD_HASHER } from '../ports/password-hasher.port';
import { USUARIOS_REPOSITORY } from '../ports/usuarios.repository.port';
import { Role } from '../../domain/roles/role.enum';
import {
  AVATAR_PUBLIC_URL,
  MAX_AVATAR_BYTES,
  UsuariosService,
} from './usuarios.service';

describe('UsuariosService', () => {
  let service: UsuariosService;
  let module: TestingModule;

  const usuariosRepository = {
    buscarPorCorreo: jest.fn(),
    buscarPorCorreoConRoles: jest.fn(),
    crear: jest.fn(),
    buscarPorIdConRoles: jest.fn(),
    buscarCredencialesPorId: jest.fn(),
    listar: jest.fn(),
    obtenerPerfil: jest.fn(),
    actualizarPerfil: jest.fn(),
    actualizarPasswordHash: jest.fn(),
    obtenerClaveAvatar: jest.fn(),
    actualizarAvatar: jest.fn(),
    buscarOCrearRol: jest.fn(),
    asignarRol: jest.fn(),
    transaccion: jest.fn(),
  };

  const passwordHasher = {
    hash: jest.fn(),
    verify: jest.fn(),
  };

  const avataresStorage = {
    upload: jest.fn(),
    download: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    Object.values(usuariosRepository).forEach((mock) => mock.mockReset());
    Object.values(passwordHasher).forEach((mock) => mock.mockReset());
    Object.values(avataresStorage).forEach((mock) => mock.mockReset());

    module = await Test.createTestingModule({
      providers: [
        UsuariosService,
        {
          provide: USUARIOS_REPOSITORY,
          useValue: usuariosRepository,
        },
        {
          provide: PASSWORD_HASHER,
          useValue: passwordHasher,
        },
        {
          provide: AVATARES_STORAGE,
          useValue: avataresStorage,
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
        avatar: null,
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

    it('expone la ruta pública del avatar sin filtrar la clave interna del bucket', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue({
        id: 'usuario-1',
        nombre: 'Juan Pérez',
        email: 'juan@ejemplo.com',
        telefono: '912345678',
        avatar: 'avatars/usuario-1/privado-uuid.jpg',
        fechaRegistro,
        roles: [Role.CIUDADANO],
      });

      const resultado = await service.obtenerMiPerfil('usuario-1');

      expect(resultado.avatar).toBe(AVATAR_PUBLIC_URL);
      expect(resultado.avatar).not.toContain('privado-uuid.jpg');
    });

    it('devuelve el perfil de un ADMIN', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue({
        id: 'usuario-admin',
        nombre: 'Administrador',
        email: 'admin@ejemplo.com',
        telefono: null,
        avatar: null,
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

  describe('actualizarMiPerfil (#325)', () => {
    const fechaRegistro = new Date('2026-10-01');

    it('actualiza nombre y teléfono conservando el rol y excluyendo passwordHash', async () => {
      const perfilActualizado = {
        id: 'usuario-1',
        nombre: 'Camila Soto Actualizada',
        email: 'camila@ejemplo.com',
        telefono: '+56987654321',
        avatar: 'avatars/usuario-1/foto.webp',
        fechaRegistro,
        roles: [Role.CIUDADANO],
      };
      usuariosRepository.actualizarPerfil.mockResolvedValue(perfilActualizado);

      const resultado = await service.actualizarMiPerfil('usuario-1', {
        nombre: 'Camila Soto Actualizada',
        telefono: '+56987654321',
      });

      expect(usuariosRepository.actualizarPerfil).toHaveBeenCalledWith(
        'usuario-1',
        {
          nombre: 'Camila Soto Actualizada',
          telefono: '+56987654321',
        },
      );
      expect(resultado).toEqual({
        ...perfilActualizado,
        avatar: AVATAR_PUBLIC_URL,
      });
      expect(resultado.roles).toEqual([Role.CIUDADANO]);
      expect(resultado).not.toHaveProperty('passwordHash');
    });

    it('permite limpiar el teléfono enviando null sin alterar el nombre', async () => {
      const perfilActualizado = {
        id: 'usuario-1',
        nombre: 'Camila Soto',
        email: 'camila@ejemplo.com',
        telefono: null,
        avatar: null,
        fechaRegistro,
        roles: [Role.ADMIN],
      };
      usuariosRepository.actualizarPerfil.mockResolvedValue(perfilActualizado);

      const resultado = await service.actualizarMiPerfil('usuario-1', {
        telefono: null,
      });

      expect(usuariosRepository.actualizarPerfil).toHaveBeenCalledWith(
        'usuario-1',
        { telefono: null },
      );
      expect(resultado.telefono).toBeNull();
      expect(resultado.roles).toEqual([Role.ADMIN]);
    });

    it('rechaza con 400 cuando no se envía ningún campo editable', async () => {
      await expect(service.actualizarMiPerfil('usuario-1', {})).rejects.toThrow(
        BadRequestException,
      );
      expect(usuariosRepository.actualizarPerfil).not.toHaveBeenCalled();
    });

    it('devuelve 404 cuando el usuario no existe', async () => {
      usuariosRepository.actualizarPerfil.mockResolvedValue(null);

      await expect(
        service.actualizarMiPerfil('usuario-inexistente', {
          nombre: 'Nuevo Nombre',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('cambiarMiPassword (#325)', () => {
    it('rechaza con 400 cuando la nueva contraseña es igual a la actual', async () => {
      await expect(
        service.cambiarMiPassword('usuario-1', {
          passwordActual: 'MismaClave123!',
          nuevaPassword: 'MismaClave123!',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(usuariosRepository.buscarCredencialesPorId).not.toHaveBeenCalled();
    });

    it('rechaza con 400 cuando la contraseña actual es incorrecta sin modificar el hash', async () => {
      usuariosRepository.buscarCredencialesPorId.mockResolvedValue({
        id: 'usuario-1',
        passwordHash: 'hash-actual',
      });
      passwordHasher.verify.mockResolvedValue(false);

      await expect(
        service.cambiarMiPassword('usuario-1', {
          passwordActual: 'Incorrecta123!',
          nuevaPassword: 'NuevaClave456!',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(passwordHasher.hash).not.toHaveBeenCalled();
      expect(usuariosRepository.actualizarPasswordHash).not.toHaveBeenCalled();
    });

    it('devuelve 404 cuando el usuario no existe', async () => {
      usuariosRepository.buscarCredencialesPorId.mockResolvedValue(null);

      await expect(
        service.cambiarMiPassword('usuario-inexistente', {
          passwordActual: 'Actual123!',
          nuevaPassword: 'NuevaClave456!',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('guarda el nuevo hash a través del puerto PasswordHasher e invalida la contraseña anterior', async () => {
      const fakeHash = (plain: string) => Promise.resolve(`hash::${plain}`);
      const fakeVerify = (plain: string, hashed: string) =>
        Promise.resolve(hashed === `hash::${plain}`);

      const hashInicial = await fakeHash('ClaveInicial123!');
      let hashPersistido = hashInicial;

      usuariosRepository.buscarCredencialesPorId.mockResolvedValue({
        id: 'usuario-1',
        passwordHash: hashInicial,
      });
      passwordHasher.verify.mockImplementation(fakeVerify);
      passwordHasher.hash.mockImplementation(fakeHash);
      usuariosRepository.actualizarPasswordHash.mockImplementation(
        async (_id, nuevoHash) => {
          hashPersistido = nuevoHash;
        },
      );

      const respuesta = await service.cambiarMiPassword('usuario-1', {
        passwordActual: 'ClaveInicial123!',
        nuevaPassword: 'ClaveNueva456!',
      });

      expect(respuesta).toEqual({
        message: 'Contraseña actualizada correctamente.',
      });
      expect(respuesta).not.toHaveProperty('passwordHash');
      expect(respuesta).not.toHaveProperty('nuevaPassword');
      expect(hashPersistido).not.toBe(hashInicial);
      await expect(fakeVerify('ClaveNueva456!', hashPersistido)).resolves.toBe(
        true,
      );
      await expect(
        fakeVerify('ClaveInicial123!', hashPersistido),
      ).resolves.toBe(false);
    });
  });

  describe('avatar del usuario autenticado (#325)', () => {
    const perfilBase = {
      id: 'usuario-1',
      nombre: 'Camila Soto',
      email: 'camila@ejemplo.com',
      telefono: null,
      avatar: null,
      fechaRegistro: new Date('2026-10-01'),
      roles: [Role.CIUDADANO],
    };
    const jpegValido = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const pngValido = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webpValido = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

    it('extraerArchivoAvatar rechaza ausencia o múltiples archivos', () => {
      expect(() => service.extraerArchivoAvatar([])).toThrow(
        BadRequestException,
      );
      expect(() =>
        service.extraerArchivoAvatar([
          { mimetype: 'image/png', buffer: pngValido },
          { mimetype: 'image/png', buffer: pngValido },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rechaza tipo MIME no permitido, archivo vacío, firma inválida y archivos mayores a 5 MB', async () => {
      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: Buffer.from('GIF89a'),
          tipoMime: 'image/gif',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: Buffer.alloc(0),
          tipoMime: 'image/png',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: Buffer.from('<html>no-es-png</html>'),
          tipoMime: 'image/png',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: Buffer.alloc(MAX_AVATAR_BYTES + 1),
          tipoMime: 'image/jpeg',
        }),
      ).rejects.toThrow(PayloadTooLargeException);

      expect(avataresStorage.upload).not.toHaveBeenCalled();
    });

    it('sube el avatar, persiste su referencia y elimina el avatar anterior', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfilBase);
      usuariosRepository.obtenerClaveAvatar.mockResolvedValue(
        'avatars/usuario-1/anterior.jpg',
      );
      avataresStorage.upload.mockResolvedValue(undefined);
      usuariosRepository.actualizarAvatar.mockResolvedValue(perfilBase);
      avataresStorage.remove.mockResolvedValue(undefined);

      const respuesta = await service.subirMiAvatar('usuario-1', {
        archivo: jpegValido,
        tipoMime: 'image/jpeg',
      });

      expect(respuesta).toEqual({
        avatar: AVATAR_PUBLIC_URL,
        tipoMime: 'image/jpeg',
        tamanoArchivo: jpegValido.length,
      });
      expect(avataresStorage.upload).toHaveBeenCalledWith(
        expect.stringMatching(/^avatars\/usuario-1\/.+\.jpg$/),
        jpegValido,
        'image/jpeg',
      );
      const claveNueva = avataresStorage.upload.mock.calls[0][0];
      expect(usuariosRepository.actualizarAvatar).toHaveBeenCalledWith(
        'usuario-1',
        claveNueva,
      );
      expect(avataresStorage.remove).toHaveBeenCalledWith(
        'avatars/usuario-1/anterior.jpg',
      );
    });

    it('conserva la referencia anterior si falla la carga en Supabase Storage', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfilBase);
      usuariosRepository.obtenerClaveAvatar.mockResolvedValue(
        'avatars/usuario-1/anterior.png',
      );
      avataresStorage.upload.mockRejectedValue(new Error('timeout supabase'));

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: pngValido,
          tipoMime: 'image/png',
        }),
      ).rejects.toThrow(BadGatewayException);

      expect(usuariosRepository.actualizarAvatar).not.toHaveBeenCalled();
      expect(avataresStorage.remove).not.toHaveBeenCalled();
    });

    it('compensa borrando el archivo nuevo y conserva el anterior si falla la actualización en BD', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfilBase);
      usuariosRepository.obtenerClaveAvatar.mockResolvedValue(
        'avatars/usuario-1/anterior.webp',
      );
      avataresStorage.upload.mockResolvedValue(undefined);
      usuariosRepository.actualizarAvatar.mockRejectedValue(
        new Error('db write error'),
      );
      avataresStorage.remove.mockResolvedValue(undefined);

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: webpValido,
          tipoMime: 'image/webp',
        }),
      ).rejects.toThrow(InternalServerErrorException);

      const claveNueva = avataresStorage.upload.mock.calls[0][0];
      expect(avataresStorage.remove).toHaveBeenCalledTimes(1);
      expect(avataresStorage.remove).toHaveBeenCalledWith(claveNueva);
    });

    it('propaga 503 si la persistencia de avatar está pendiente de migración #324 sin subir objeto', async () => {
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfilBase);
      usuariosRepository.obtenerClaveAvatar.mockRejectedValue(
        new ServiceUnavailableException('Pendiente #324'),
      );

      await expect(
        service.subirMiAvatar('usuario-1', {
          archivo: pngValido,
          tipoMime: 'image/png',
        }),
      ).rejects.toThrow(ServiceUnavailableException);

      expect(avataresStorage.upload).not.toHaveBeenCalled();
    });

    it('descarga el binario del avatar registrado y maneja ausencia con 404', async () => {
      const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
      usuariosRepository.obtenerPerfil.mockResolvedValue(perfilBase);
      usuariosRepository.obtenerClaveAvatar.mockResolvedValueOnce(
        'avatars/usuario-1/foto.png',
      );
      avataresStorage.download.mockResolvedValueOnce({
        buffer: bytes,
        contentType: 'image/png',
      });

      const descargado = await service.obtenerMiAvatar('usuario-1');
      expect(descargado).toEqual({ archivo: bytes, tipoMime: 'image/png' });

      usuariosRepository.obtenerClaveAvatar.mockResolvedValueOnce(null);
      await expect(service.obtenerMiAvatar('usuario-1')).rejects.toThrow(
        NotFoundException,
      );

      usuariosRepository.obtenerClaveAvatar.mockResolvedValueOnce(
        'avatars/usuario-1/huerfano.jpg',
      );
      avataresStorage.download.mockRejectedValueOnce(
        new AvatarObjectNotFoundError('avatars/usuario-1/huerfano.jpg'),
      );
      await expect(service.obtenerMiAvatar('usuario-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
