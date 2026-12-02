import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AuthUsuariosClient } from '../../infrastructure/clients/auth-usuarios.client';
import { IncidentesService } from './incidentes.service';
import {
  construirMensajeAsignacion,
  construirMensajeCambioEstado,
  IncidentesNotificacionesClient,
} from '../../infrastructure/clients/incidentes-notificaciones.client';
import { PrismaService } from '../../infrastructure/persistence/prisma/prisma.service';
import { PrismaIncidentesRepository } from '../../infrastructure/persistence/repositories/prisma-incidentes.repository';

const INCIDENTE_ID = 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a13';
const USUARIO_REPORTA_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const USUARIO_ADMIN_ID = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12';
const USUARIO_ASIGNADO_ID = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31';
const ESTADO_DESTINO_ID = 'd0eebc99-9c0b-4ef8-bb6d-6bb9bd380a15';

describe('Generacion y persistencia de notificaciones de incidentes (#113)', () => {
  describe('Constructores de mensajes descriptivos', () => {
    it('incluye titulo, estado anterior, estado nuevo y observacion en cambio de estado', () => {
      const mensaje = construirMensajeCambioEstado({
        incidenteId: INCIDENTE_ID,
        titulo: 'Fuga de agua matriz',
        usuarioReportaId: USUARIO_REPORTA_ID,
        estadoAnterior: 'Nuevo',
        estadoNuevo: 'En revisión',
        observacion: 'Se deriva a cuadrilla municipal',
      });

      expect(mensaje).toBe(
        'Tu incidente "Fuga de agua matriz" cambió de estado de "Nuevo" a "En revisión". Observación: Se deriva a cuadrilla municipal',
      );
    });

    it('construye mensaje comprensible de asignacion y reasignacion', () => {
      expect(
        construirMensajeAsignacion({
          incidenteId: INCIDENTE_ID,
          titulo: 'Semáforo apagado',
          usuarioAsignadoId: USUARIO_ADMIN_ID,
          esReasignacion: false,
        }),
      ).toBe(
        'Se te ha asignado como responsable de el incidente "Semáforo apagado".',
      );

      expect(
        construirMensajeAsignacion({
          incidenteId: INCIDENTE_ID,
          titulo: 'Semáforo apagado',
          usuarioAsignadoId: USUARIO_ADMIN_ID,
          esReasignacion: true,
        }),
      ).toBe(
        'Se te ha reasignado como responsable de el incidente "Semáforo apagado".',
      );
    });
  });

  describe('IncidentesNotificacionesClient', () => {
    const fetchOriginal = global.fetch;
    let fetchMock: jest.Mock;

    beforeEach(() => {
      fetchMock = jest.fn();
      global.fetch = fetchMock as unknown as typeof fetch;
    });

    afterEach(() => {
      global.fetch = fetchOriginal;
    });

    it('envia POST /notificaciones al microservicio de Notificaciones con usuarioId, incidenteId y mensaje', async () => {
      fetchMock.mockResolvedValue({ ok: true, status: 201 });
      const config = {
        get: jest.fn((key: string) => {
          if (key === 'NOTIFICACIONES_SERVICE_URL') {
            return 'http://notificaciones-svc:3003/';
          }
          if (key === 'INTERNAL_SERVICE_TOKEN') {
            return 'token-interno-prueba';
          }
          return undefined;
        }),
      } as unknown as ConfigService;
      const client = new IncidentesNotificacionesClient(config);

      const enviado = await client.notificarCambioEstado({
        incidenteId: INCIDENTE_ID,
        titulo: 'Bache profundo',
        usuarioReportaId: USUARIO_REPORTA_ID,
        estadoAnterior: 'Nuevo',
        estadoNuevo: 'En revisión',
        observacion: 'Inspección programada',
      });

      expect(enviado).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(
        'http://notificaciones-svc:3003/notificaciones',
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-internal-service-token': 'token-interno-prueba',
          },
          body: JSON.stringify({
            usuarioId: USUARIO_REPORTA_ID,
            incidenteId: INCIDENTE_ID,
            mensaje:
              'Tu incidente "Bache profundo" cambió de estado de "Nuevo" a "En revisión". Observación: Inspección programada',
          }),
          signal: expect.any(AbortSignal),
        },
      );
    });

    it('gestiona de forma controlada un error HTTP o de red sin lanzar excepcion', async () => {
      fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));
      const client = new IncidentesNotificacionesClient();

      await expect(
        client.notificarCambioEstado({
          incidenteId: INCIDENTE_ID,
          usuarioReportaId: USUARIO_REPORTA_ID,
          estadoNuevo: 'En revisión',
        }),
      ).resolves.toBe(false);
    });
  });

  describe('Integracion con IncidentesService.updateEstado', () => {
    let tx: {
      $queryRaw: jest.Mock;
      incidente: { findUnique: jest.Mock; update: jest.Mock };
      estado: { findUnique: jest.Mock };
      historialEstado: { create: jest.Mock };
    };
    let prisma: { $transaction: jest.Mock };
    let notificacionesClient: {
      notificarCambioEstado: jest.Mock;
      notificarNuevoIncidente: jest.Mock;
    };
    let service: IncidentesService;

    beforeEach(() => {
      tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: INCIDENTE_ID }]),
        incidente: {
          findUnique: jest.fn().mockResolvedValue({
            id: INCIDENTE_ID,
            titulo: 'Luminaria dañada',
            usuarioReportaId: USUARIO_REPORTA_ID,
            estado: { nombre: 'Nuevo' },
          }),
          update: jest.fn().mockResolvedValue({
            id: INCIDENTE_ID,
            titulo: 'Luminaria dañada',
            usuarioReportaId: USUARIO_REPORTA_ID,
            estadoId: ESTADO_DESTINO_ID,
            estado: { id: ESTADO_DESTINO_ID, nombre: 'En revisión' },
            evidencias: [],
          }),
        },
        estado: {
          findUnique: jest.fn().mockResolvedValue({
            id: ESTADO_DESTINO_ID,
            nombre: 'En revisión',
          }),
        },
        historialEstado: {
          create: jest.fn().mockResolvedValue({ id: 'hist-1' }),
        },
      };

      prisma = {
        $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(tx)),
      };

      notificacionesClient = {
        notificarCambioEstado: jest.fn().mockResolvedValue(true),
        notificarNuevoIncidente: jest.fn().mockResolvedValue(true),
      };

      service = new IncidentesService(
        new PrismaIncidentesRepository(prisma as unknown as PrismaService),
        { obtenerUsuarioConRoles: jest.fn(), listarIdsDestinatariosNotificacion: jest.fn().mockResolvedValue([]) } as unknown as AuthUsuariosClient,
        notificacionesClient as unknown as IncidentesNotificacionesClient,
      );
    });

    it('genera exactamente una notificacion para el usuario que reporto el incidente cuando cambia el estado', async () => {
      await service.updateEstado(
        INCIDENTE_ID,
        { estado: 'En revisión', observacion: 'En evaluacion tecnica' },
        USUARIO_ADMIN_ID,
      );

      expect(notificacionesClient.notificarCambioEstado).toHaveBeenCalledTimes(1);
      expect(notificacionesClient.notificarCambioEstado).toHaveBeenCalledWith({
        incidenteId: INCIDENTE_ID,
        titulo: 'Luminaria dañada',
        usuarioReportaId: USUARIO_REPORTA_ID,
        estadoAnterior: 'Nuevo',
        estadoNuevo: 'En revisión',
        observacion: 'En evaluacion tecnica',
      });
    });

    it('no genera notificaciones duplicadas ni envia notificacion si la transicion de estado es rechazada', async () => {
      tx.incidente.findUnique.mockResolvedValue({
        id: INCIDENTE_ID,
        titulo: 'Luminaria dañada',
        usuarioReportaId: USUARIO_REPORTA_ID,
        estado: { nombre: 'Nuevo' },
      });
      tx.estado.findUnique.mockResolvedValue({
        id: ESTADO_DESTINO_ID,
        nombre: 'Cerrado',
      });

      await expect(
        service.updateEstado(
          INCIDENTE_ID,
          { estado: 'Cerrado', observacion: 'Cierre directo' },
          USUARIO_ADMIN_ID,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(notificacionesClient.notificarCambioEstado).not.toHaveBeenCalled();
    });

    it('mantiene exitoso el cambio de estado si el servicio de notificaciones falla', async () => {
      notificacionesClient.notificarCambioEstado.mockResolvedValue(false);

      const resultado = await service.updateEstado(
        INCIDENTE_ID,
        { estado: 'En revisión', observacion: 'Revision inicial' },
        USUARIO_ADMIN_ID,
      );

      expect(resultado.estado.nombre).toBe('En revisión');
      expect(notificacionesClient.notificarCambioEstado).toHaveBeenCalledTimes(1);
    });
  });

  describe('Integracion con IncidentesService.asignarResponsable (#123)', () => {
    let tx: {
      $queryRaw: jest.Mock;
      incidente: { findUnique: jest.Mock };
      asignacion: { findFirst: jest.Mock; update: jest.Mock; create: jest.Mock };
      historialEstado: { create: jest.Mock };
    };
    let prisma: { $transaction: jest.Mock };
    let authUsuariosClient: { obtenerUsuarioConRoles: jest.Mock };
    let notificacionesClient: { notificarAsignacion: jest.Mock };
    let service: IncidentesService;

    beforeEach(() => {
      tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: INCIDENTE_ID }]),
        incidente: {
          findUnique: jest.fn().mockResolvedValue({
            id: INCIDENTE_ID,
            estadoId: ESTADO_DESTINO_ID,
            titulo: 'Semáforo apagado',
          }),
        },
        asignacion: {
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
          create: jest.fn().mockImplementation(async ({ data }) => ({
            id: 'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a41',
            fechaAsignacion: new Date('2026-11-01T12:00:00.000Z'),
            ...data,
          })),
        },
        historialEstado: {
          create: jest.fn().mockResolvedValue({ id: 'hist-asig-1' }),
        },
      };

      prisma = {
        $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(tx)),
      };

      authUsuariosClient = {
        obtenerUsuarioConRoles: jest.fn().mockResolvedValue({
          id: USUARIO_ASIGNADO_ID,
          nombre: 'Admin Asignado',
          email: 'admin@uct.cl',
          roles: ['ADMIN'],
        }),
      };

      notificacionesClient = {
        notificarAsignacion: jest.fn().mockResolvedValue(true),
      };

      service = new IncidentesService(
        new PrismaIncidentesRepository(prisma as unknown as PrismaService),
        authUsuariosClient as unknown as AuthUsuariosClient,
        notificacionesClient as unknown as IncidentesNotificacionesClient,
      );
    });

    it('emite notificacion de asignacion inicial al responsable asignado', async () => {
      await service.asignarResponsable(
        INCIDENTE_ID,
        { usuarioAsignadoId: USUARIO_ASIGNADO_ID },
        USUARIO_ADMIN_ID,
        'Bearer token',
      );

      expect(notificacionesClient.notificarAsignacion).toHaveBeenCalledTimes(1);
      expect(notificacionesClient.notificarAsignacion).toHaveBeenCalledWith({
        incidenteId: INCIDENTE_ID,
        titulo: 'Semáforo apagado',
        usuarioAsignadoId: USUARIO_ASIGNADO_ID,
        esReasignacion: false,
      });
    });

    it('emite notificacion de reasignacion cuando habia un responsable previo distinto', async () => {
      tx.asignacion.findFirst.mockResolvedValue({
        id: 'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a40',
        incidenteId: INCIDENTE_ID,
        usuarioAsignadoId: USUARIO_ADMIN_ID,
        asignadoPorId: USUARIO_ADMIN_ID,
        fechaAsignacion: new Date('2026-10-30T10:00:00.000Z'),
        activa: true,
      });

      await service.asignarResponsable(
        INCIDENTE_ID,
        { usuarioAsignadoId: USUARIO_ASIGNADO_ID },
        USUARIO_ADMIN_ID,
        'Bearer token',
      );

      expect(notificacionesClient.notificarAsignacion).toHaveBeenCalledTimes(1);
      expect(notificacionesClient.notificarAsignacion).toHaveBeenCalledWith({
        incidenteId: INCIDENTE_ID,
        titulo: 'Semáforo apagado',
        usuarioAsignadoId: USUARIO_ASIGNADO_ID,
        esReasignacion: true,
      });
    });

    it('no genera notificaciones duplicadas si el incidente ya estaba asignado al mismo usuario', async () => {
      tx.asignacion.findFirst.mockResolvedValue({
        id: 'f0eebc99-9c0b-4ef8-bb6d-6bb9bd380a41',
        incidenteId: INCIDENTE_ID,
        usuarioAsignadoId: USUARIO_ASIGNADO_ID,
        asignadoPorId: USUARIO_ADMIN_ID,
        fechaAsignacion: new Date('2026-10-30T10:00:00.000Z'),
        activa: true,
      });

      await service.asignarResponsable(
        INCIDENTE_ID,
        { usuarioAsignadoId: USUARIO_ASIGNADO_ID },
        USUARIO_ADMIN_ID,
        'Bearer token',
      );

      expect(notificacionesClient.notificarAsignacion).not.toHaveBeenCalled();
    });
  });

  describe('Integracion con IncidentesService.create - nuevo incidente', () => {
    it('notifica a otros usuarios excluyendo al reportante tras crear el incidente', async () => {
      const tx = {
        ubicacion: {
          create: jest.fn().mockResolvedValue({ id: '10eebc99-9c0b-4ef8-bb6d-6bb9bd380a10' }),
        },
        categoria: {
          findUnique: jest.fn().mockResolvedValue({
            id: '40eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
            nombre: 'Vialidad',
            prioridadBase: 3,
          }),
        },
        estado: {
          findFirst: jest.fn().mockResolvedValue({
            id: '30eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
            nombre: 'Nuevo',
          }),
        },
        incidente: {
          create: jest.fn().mockResolvedValue({
            id: INCIDENTE_ID,
            titulo: 'Semáforo apagado',
            descripcion: 'Sin luz',
            categoriaId: '40eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
            estadoId: '30eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
            usuarioReportaId: USUARIO_REPORTA_ID,
            nivelPrioridad: 3,
            categoria: { id: '40eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', nombre: 'Vialidad' },
            estado: { id: '30eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', nombre: 'Nuevo' },
            ubicacion: {
              latitud: -38.73,
              longitud: -72.59,
              direccionReferencia: 'Av. Alemania 0123',
              comuna: 'Temuco',
              region: 'La Araucanía',
              sector: 'Centro',
            },
          }),
        },
        historialEstado: { create: jest.fn() },
      };

      const prisma = {
        $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
        ...tx,
      };

      const authUsuariosClient = {
        obtenerUsuarioConRoles: jest.fn(),
        listarIdsDestinatariosNotificacion: jest
          .fn()
          .mockResolvedValue([USUARIO_ADMIN_ID, USUARIO_REPORTA_ID, '50eebc99-9c0b-4ef8-bb6d-6bb9bd380a55']),
      };

      const notificacionesClient = {
        notificarCambioEstado: jest.fn().mockResolvedValue(true),
        notificarAsignacion: jest.fn().mockResolvedValue(true),
        notificarNuevoIncidente: jest.fn().mockResolvedValue(true),
      };

      const service = new IncidentesService(
        new PrismaIncidentesRepository(prisma as unknown as PrismaService),
        authUsuariosClient as unknown as AuthUsuariosClient,
        notificacionesClient as unknown as IncidentesNotificacionesClient,
      );

      await service.create({
        titulo: 'Semáforo apagado',
        descripcion: 'Sin luz',
        categoriaId: '40eebc99-9c0b-4ef8-bb6d-6bb9bd380a44',
        usuarioReportaId: USUARIO_REPORTA_ID,
        ubicacion: {
          latitud: -38.73,
          longitud: -72.59,
          direccionReferencia: 'Av. Alemania 0123',
          comuna: 'Temuco',
          region: 'La Araucanía',
          sector: 'Centro',
        },
      } as any);

      expect(authUsuariosClient.listarIdsDestinatariosNotificacion).toHaveBeenCalledWith(
        USUARIO_REPORTA_ID,
      );
      expect(notificacionesClient.notificarNuevoIncidente).toHaveBeenCalledWith(
        expect.objectContaining({
          incidenteId: INCIDENTE_ID,
          titulo: 'Semáforo apagado',
          usuarioReportaId: USUARIO_REPORTA_ID,
        }),
      );
      const evento = notificacionesClient.notificarNuevoIncidente.mock.calls[0][0];
      expect(evento.usuarioIds).not.toContain(USUARIO_REPORTA_ID);
      expect(evento.usuarioIds).toEqual(
        expect.arrayContaining([USUARIO_ADMIN_ID, '50eebc99-9c0b-4ef8-bb6d-6bb9bd380a55']),
      );
    });
  });
});
