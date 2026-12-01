import { Test, TestingModule } from '@nestjs/testing';

import { Role } from '../../../domain/roles/role.enum';
import { PrismaService } from '../prisma/prisma.service';
import { PrismaUsuariosRepository } from './prisma-usuarios.repository';

describe('PrismaUsuariosRepository', () => {
  let repository: PrismaUsuariosRepository;

  const prisma = {
    usuario: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    rol: {
      upsert: jest.fn(),
    },
    usuarioRol: {
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    Object.values(prisma).forEach((model) => {
      if (typeof model === 'object') {
        Object.values(model).forEach((method) => method.mockReset());
      } else {
        model.mockReset();
      }
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrismaUsuariosRepository,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    repository = module.get(PrismaUsuariosRepository);
  });

  it('busca por correo e incluye los roles cuando se requieren para autenticación', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);

    await repository.buscarPorCorreoConRoles('admin@ejemplo.com');

    expect(prisma.usuario.findUnique).toHaveBeenCalledWith({
      where: { email: 'admin@ejemplo.com' },
      include: { roles: { include: { rol: true } } },
    });
  });

  it('crea el usuario con los datos proporcionados', async () => {
    const usuario = {
      nombre: 'Juan',
      email: 'juan@ejemplo.com',
      passwordHash: 'hash',
    };
    prisma.usuario.create.mockResolvedValue({ id: 'usuario-1', ...usuario });

    await repository.crear(usuario);

    expect(prisma.usuario.create).toHaveBeenCalledWith({
      data: usuario,
      select: {
        id: true,
        nombre: true,
        email: true,
        passwordHash: true,
        telefono: true,
        fechaRegistro: true,
      },
    });
  });

  it('obtiene un usuario con roles sin cargar el hash de contraseña', async () => {
    prisma.usuario.findUnique.mockResolvedValue(null);

    await repository.buscarPorIdConRoles('usuario-1');

    expect(prisma.usuario.findUnique).toHaveBeenCalledWith({
      where: { id: 'usuario-1' },
      select: expect.not.objectContaining({ passwordHash: true }),
    });
  });

  it('lista de forma paginada, filtra por rol y excluye el hash', async () => {
    prisma.usuario.findMany.mockResolvedValue([
      {
        id: 'usuario-1',
        nombre: 'Admin',
        email: 'admin@ejemplo.com',
        telefono: null,
        fechaRegistro: new Date('2026-10-01'),
        roles: [{ rol: { nombre: Role.ADMIN } }],
      },
    ]);
    prisma.usuario.count.mockResolvedValue(1);
    prisma.$transaction.mockResolvedValue([
      [
        {
          id: 'usuario-1',
          nombre: 'Admin',
          email: 'admin@ejemplo.com',
          telefono: null,
          fechaRegistro: new Date('2026-10-01'),
          roles: [{ rol: { nombre: Role.ADMIN } }],
        },
      ],
      1,
    ]);

    const resultado = await repository.listar({
      skip: 10,
      take: 10,
      rol: Role.ADMIN,
    });

    expect(prisma.usuario.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [{ fechaRegistro: 'desc' }, { id: 'asc' }],
        select: expect.not.objectContaining({ passwordHash: true }),
      }),
    );
    expect(prisma.usuario.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          roles: {
            some: { rol: { nombre: Role.ADMIN } },
          },
        },
      }),
    );
    expect(resultado).toEqual({
      usuarios: [
        {
          id: 'usuario-1',
          nombre: 'Admin',
          email: 'admin@ejemplo.com',
          telefono: null,
          fechaRegistro: new Date('2026-10-01'),
          roles: [Role.ADMIN],
        },
      ],
      total: 1,
    });
  });

  it('obtiene un perfil sin seleccionar datos de contraseña', async () => {
    prisma.usuario.findUnique.mockResolvedValue({
      id: 'usuario-1',
      nombre: 'Juan',
      email: 'juan@ejemplo.com',
      telefono: null,
      fechaRegistro: new Date('2026-10-01'),
      roles: [{ rol: { nombre: Role.CIUDADANO } }],
    });

    const resultado = await repository.obtenerPerfil('usuario-1');

    expect(prisma.usuario.findUnique).toHaveBeenCalledWith({
      where: { id: 'usuario-1' },
      select: expect.not.objectContaining({ passwordHash: true }),
    });
    expect(resultado?.roles).toEqual([Role.CIUDADANO]);
  });

  it('ejecuta el reemplazo de roles mediante la transacción del repositorio', async () => {
    const tx = {
      usuario: { findUnique: jest.fn() },
      rol: { upsert: jest.fn() },
      usuarioRol: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    prisma.$transaction.mockImplementation((operation) => operation(tx));
    tx.usuario.findUnique.mockResolvedValue(null);
    tx.rol.upsert.mockResolvedValue({
      id: 'rol-admin',
      nombre: Role.ADMIN,
    });

    await repository.transaccion(async (transaccion) => {
      await transaccion.buscarPorIdConRoles('usuario-1');
      const rol = await transaccion.buscarOCrearRol(Role.ADMIN);
      await transaccion.eliminarRoles('usuario-1');
      await transaccion.asignarRol('usuario-1', rol.id);
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.usuario.findUnique).toHaveBeenCalledWith({
      where: { id: 'usuario-1' },
      select: expect.not.objectContaining({ passwordHash: true }),
    });
    expect(tx.rol.upsert).toHaveBeenCalledWith({
      where: { nombre: Role.ADMIN },
      update: {},
      create: { nombre: Role.ADMIN },
    });
    expect(tx.usuarioRol.deleteMany).toHaveBeenCalledWith({
      where: { usuarioId: 'usuario-1' },
    });
    expect(tx.usuarioRol.create).toHaveBeenCalledWith({
      data: { usuarioId: 'usuario-1', rolId: 'rol-admin' },
    });
  });
});
