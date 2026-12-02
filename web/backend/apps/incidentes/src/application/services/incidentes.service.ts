import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  coordenadasDentroDeAraucania,
  comunaPerteneceACiudad,
  comunasDeCiudad,
  esComunaDeAraucania,
  esRegionAraucania,
  LIMITES_ARAUCANIA,
} from '../../domain/ubicacion/ciudades-araucania.constants';
import { toIncidenteDetalleResponse } from '../mappers/incidente-detalle.mapper';
import { isUUID } from 'class-validator';
import { CreateIncidenteDto } from '../dto/create-incidente.dto';
import { FindIncidentesQueryDto } from '../dto/find-incidentes-query.dto';
import { UpdateEstadoDto } from '../dto/update-estado.dto';
import { UpdatePrioridadDto } from '../dto/update-prioridad.dto';
import {
  esEstadoIncidente,
  esTransicionPermitida,
} from '../../domain/estado/transiciones-incidente.constants';
import {
  esPrioridadValida,
  PRIORIDAD_MAXIMA,
  PRIORIDAD_MINIMA,
} from '../../domain/prioridad/prioridad.constants';
import { toHistorialEstadoResponse } from '../mappers/historial-estado.mapper';
import { toIncidenteResponse } from '../mappers/incidente.mapper';
import { AsignarResponsableDto } from '../dto/asignar-responsable.dto';
import { toAsignacionResponse } from '../mappers/asignacion.mapper';
import { INCIDENTES_REPOSITORY } from '../ports/incidentes.repository.port';
import type { IncidentesRepository } from '../../domain/repositories/incidentes.repository';
import { AUTH_USUARIOS_PORT } from '../ports/auth-usuarios.port';
import type { AuthUsuariosPort } from '../ports/auth-usuarios.port';
import { INCIDENTES_NOTIFICACIONES_PORT } from '../ports/incidentes-notificaciones.port';
import type { IncidentesNotificacionesPort } from '../ports/incidentes-notificaciones.port';

@Injectable()
export class IncidentesService {
  constructor(
    @Inject(INCIDENTES_REPOSITORY)
    private readonly incidentesRepository: IncidentesRepository,
    @Inject(AUTH_USUARIOS_PORT)
    private readonly authUsuariosClient: AuthUsuariosPort,
    @Inject(INCIDENTES_NOTIFICACIONES_PORT)
    private readonly notificacionesClient: IncidentesNotificacionesPort,
  ) {}

  async findAll(filtros: FindIncidentesQueryDto = {}) {
    const criterios: {
      usuarioReportaId?: string;
      estadoId?: string;
      categoriaId?: string;
      comuna?: { equals: string } | { oneOf: string[] };
    } = {};
    const comuna = filtros.comuna?.trim();
    const ciudad = filtros.ciudad?.trim();

    if (filtros.usuarioReportaId) {
      criterios.usuarioReportaId = filtros.usuarioReportaId;
    }
    if (filtros.estadoId) criterios.estadoId = filtros.estadoId;
    if (filtros.categoriaId) criterios.categoriaId = filtros.categoriaId;

    if (ciudad) {
      const comunas = comunasDeCiudad(ciudad);

      if (comunas.length === 0) return [];

      if (comuna) {
        if (!comunaPerteneceACiudad(comuna, ciudad)) return [];
        criterios.comuna = { equals: comuna };
      } else {
        criterios.comuna = { oneOf: [...comunas] };
      }
    } else if (comuna) {
      criterios.comuna = { equals: comuna };
    }

    const incidentes = await this.incidentesRepository.listar(criterios);
    return incidentes.map(toIncidenteResponse);
  }

  async findOne(id: string) {
    if (!isUUID(id, 'all'))
      throw new BadRequestException('El id del incidente debe ser un UUID valido');

    const incidente = await this.incidentesRepository.buscarPorId(id);
    if (!incidente) throw new NotFoundException(`Incidente ${id} no encontrado`);

    // El detalle reutiliza la misma logica de consulta del historial de #120,
    // pero sin realizar una llamada HTTP interna al endpoint de historial.
    const [historial, asignacionActiva] = await Promise.all([
      this.obtenerHistorial(id),
      this.incidentesRepository.buscarAsignacionActiva(id),
    ]);

    return toIncidenteDetalleResponse(
      incidente,
      historial,
      asignacionActiva ? toAsignacionResponse(asignacionActiva) : null,
    );
  }

  async findHistorial(id: string) {
    if (!isUUID(id, 'all'))
      throw new BadRequestException('El id del incidente debe ser un UUID valido');
    // La existencia se verifica antes de consultar el historial para distinguir
    // un incidente inexistente (404) de un incidente sin registros ([]).
    const incidente = await this.incidentesRepository.buscarId(id);
    if (!incidente) throw new NotFoundException(`Incidente ${id} no encontrado`);

    return this.obtenerHistorial(id);
  }

  private async obtenerHistorial(incidenteId: string) {
    const historial =
      await this.incidentesRepository.buscarHistorialConEstado(incidenteId);
    return historial.map(toHistorialEstadoResponse);
  }
  /**
   * Valida la coherencia de la ubicacion antes de cualquier escritura (#336).
   * Aplica tanto a ubicaciones seleccionadas en el mapa como a las obtenidas
   * por GPS: ambas deben caer dentro de La Araucanía y describir una comuna
   * y una direccion reales del catalogo existente.
   */
  private validarUbicacion(dto: CreateIncidenteDto): void {
    const ubicacion = dto?.ubicacion;
    if (!ubicacion)
      throw new BadRequestException('La ubicacion es obligatoria');

    const { latitud, longitud, direccionReferencia, comuna, region, sector } =
      ubicacion;

    if (typeof latitud !== 'number' || !Number.isFinite(latitud))
      throw new BadRequestException(
        'La latitud debe ser un valor numerico finito',
      );
    if (typeof longitud !== 'number' || !Number.isFinite(longitud))
      throw new BadRequestException(
        'La longitud debe ser un valor numerico finito',
      );

    if (!coordenadasDentroDeAraucania(latitud, longitud))
      throw new BadRequestException(
        `Las coordenadas (${latitud}, ${longitud}) estan fuera de los limites de La Araucania ` +
          `(latitud ${LIMITES_ARAUCANIA.latitudMinima} a ${LIMITES_ARAUCANIA.latitudMaxima}, ` +
          `longitud ${LIMITES_ARAUCANIA.longitudMinima} a ${LIMITES_ARAUCANIA.longitudMaxima})`,
      );

    if (typeof region !== 'string' || !esRegionAraucania(region))
      throw new BadRequestException('La region debe ser La Araucania');

    // El contrato actual no expone un campo `ciudad`; la coherencia se resuelve
    // contra el catalogo oficial de comunas de La Araucanía.
    if (typeof comuna !== 'string' || !esComunaDeAraucania(comuna))
      throw new BadRequestException(
        `La comuna "${comuna}" no pertenece a La Araucania`,
      );

    if (typeof direccionReferencia !== 'string' || !direccionReferencia.trim())
      throw new BadRequestException('La direccion de referencia es obligatoria');

    if (typeof sector !== 'string' || !sector.trim())
      throw new BadRequestException('El sector es obligatorio');
  }

  async create(dto: CreateIncidenteDto) {
    if (!dto.titulo?.trim() || !dto.descripcion?.trim() || !dto.ubicacion)
      throw new BadRequestException('titulo, descripcion y ubicacion son obligatorios');

    this.validarUbicacion(dto);

    const categoria = await this.incidentesRepository.buscarCategoria(
      dto.categoriaId,
    );
    if (!categoria) throw new BadRequestException('La categoria indicada no existe');
    if (!esPrioridadValida(categoria.prioridadBase))
      throw new BadRequestException(
        `La categoria no tiene una prioridad base valida (debe ser un entero entre ${PRIORIDAD_MINIMA} y ${PRIORIDAD_MAXIMA})`,
      );

    const estado = await this.incidentesRepository.buscarEstadoPorNombre(
      'Nuevo',
    );
    if (!estado) throw new BadRequestException('Falta seed de estados');

    const incidente = await this.incidentesRepository.crearReporte({
      titulo: dto.titulo,
      descripcion: dto.descripcion,
      categoriaId: dto.categoriaId,
      estadoId: estado.id,
      ubicacion: dto.ubicacion,
      usuarioReportaId: dto.usuarioReportaId,
      // La prioridad se deriva de la categoría, no del valor enviado por el cliente.
      nivelPrioridad: categoria.prioridadBase,
    });

    // Notificación best-effort: no debe revertir la creación del incidente.
    await this.notificarNuevoIncidenteCreado(incidente);

    return toIncidenteResponse(incidente);
  }

  private async notificarNuevoIncidenteCreado(incidente: {
    id: string;
    titulo: string;
    usuarioReportaId: string;
  }): Promise<void> {
    try {
      const destinatarios =
        await this.authUsuariosClient.listarIdsDestinatariosNotificacion(
          incidente.usuarioReportaId,
        );

      const usuarioIds = destinatarios.filter(
        (id) => id !== incidente.usuarioReportaId,
      );

      if (usuarioIds.length === 0) {
        return;
      }

      await this.notificacionesClient.notificarNuevoIncidente({
        incidenteId: incidente.id,
        titulo: incidente.titulo,
        usuarioReportaId: incidente.usuarioReportaId,
        usuarioIds,
      });
    } catch {
      // El fallo de notificaciones no debe impedir que el reporte se cree.
    }
  }

  async updatePrioridad(id: string, dto: UpdatePrioridadDto) {
    if (!isUUID(id, 'all'))
      throw new BadRequestException('El id del incidente debe ser un UUID valido');

    if (!esPrioridadValida(dto?.nivelPrioridad))
      throw new BadRequestException(
        `El nivel de prioridad debe ser un entero entre ${PRIORIDAD_MINIMA} y ${PRIORIDAD_MAXIMA}`,
      );

    const existente = await this.incidentesRepository.buscarId(id);
    if (!existente) throw new NotFoundException(`Incidente ${id} no encontrado`);

    // Solo se actualiza nivelPrioridad: categoria, estado y asignaciones quedan intactas.
    const incidente = await this.incidentesRepository.actualizarPrioridad(
      id,
      dto.nivelPrioridad,
    );

    return toIncidenteResponse(incidente);
  }

  async updateEstado(id: string, dto: UpdateEstadoDto, usuarioId: string) {
    if (!isUUID(id, 'all'))
      throw new BadRequestException('El id del incidente debe ser un UUID valido');

    if (!esEstadoIncidente(dto?.estado))
      throw new BadRequestException('El estado solicitado no es valido');

    if (typeof dto?.observacion !== 'string' || !dto.observacion.trim())
      throw new BadRequestException('La observacion es obligatoria');

    if (!isUUID(usuarioId, 'all'))
      throw new UnauthorizedException('Usuario autenticado no identificado');

    const observacion = dto.observacion.trim();

    // La lectura del estado actual, la validacion de la transicion y las dos
    // escrituras ocurren en la misma transaccion. El bloqueo FOR UPDATE evita
    // que dos solicitudes concurrentes validen contra el mismo estado de origen.
    const { actualizado, estadoAnterior, usuarioReportaId, titulo } =
      await this.incidentesRepository.transaccion(async (repositorio) => {
        const existe = await repositorio.bloquearIncidente(id);
        if (!existe)
          throw new NotFoundException(`Incidente ${id} no encontrado`);

        const incidente = await repositorio.buscarParaCambioEstado(id);
        if (!incidente)
          throw new NotFoundException(`Incidente ${id} no encontrado`);

        const destino = await repositorio.buscarEstadoPorNombre(dto.estado);
        if (!destino)
          throw new NotFoundException(`Estado ${dto.estado} no encontrado`);

        const estadoActual = incidente.estado?.nombre;
        if (!esTransicionPermitida(estadoActual, destino.nombre)) {
          throw new ConflictException(
            `Transicion no permitida de "${estadoActual ?? 'desconocido'}" a "${destino.nombre}"`,
          );
        }

        const incidenteActualizado = await repositorio.actualizarEstado(
          id,
          destino.id,
        );

        await repositorio.crearHistorial({
          incidenteId: id,
          estadoId: destino.id,
          usuarioId,
          observacion,
        });

        return {
          actualizado: incidenteActualizado,
          estadoAnterior: estadoActual,
          usuarioReportaId: incidente.usuarioReportaId,
          titulo: incidente.titulo,
        };
      });

    // La notificacion se emite una unica vez tras confirmar la transaccion de BD.
    // Cualquier error de comunicacion o persistencia en el microservicio de
    // notificaciones es gestionado de forma controlada por el cliente sin
    // revertir el cambio de estado ya aplicado (#113).
    if (usuarioReportaId) {
      await this.notificacionesClient.notificarCambioEstado({
        incidenteId: id,
        titulo,
        usuarioReportaId,
        estadoAnterior,
        estadoNuevo: dto.estado,
        observacion,
      });
    }

    return toIncidenteResponse(actualizado);
  }

  async asignarResponsable(id: string, dto: AsignarResponsableDto, actorId: string, authHeader?: string) {
    if (!isUUID(id, 'all'))
      throw new BadRequestException('El id del incidente debe ser un UUID valido');
    if (!isUUID(dto?.usuarioAsignadoId, 'all'))
      throw new BadRequestException('El usuario asignado debe ser un UUID valido');
    if (!isUUID(actorId, 'all'))
      throw new UnauthorizedException('Usuario autenticado no identificado');

    // Validar que el usuario propuesto exista y tenga rol ADMIN vigente
    const usuarioAsignado = await this.authUsuariosClient.obtenerUsuarioConRoles(
      dto.usuarioAsignadoId,
      authHeader,
    );
    const roles = Array.isArray(usuarioAsignado.roles) ? usuarioAsignado.roles : [];
    if (!roles.includes('ADMIN')) {
      throw new BadRequestException('El usuario propuesto debe tener rol ADMIN vigente');
    }

    // Asignación y reasignación atómicas, garantizando max 1 activa, trazabilidad y registro en historial
    const { respuesta, debeNotificar, esReasignacion, titulo } =
      await this.incidentesRepository.transaccion(async (repositorio) => {
        // Bloquear incidente
        const existe = await repositorio.bloquearIncidente(id);
        if (!existe) {
          throw new NotFoundException(`Incidente ${id} no encontrado`);
        }

        const incidente = await repositorio.buscarParaAsignacion(id);
        if (!incidente) throw new NotFoundException(`Incidente ${id} no encontrado`);

        // Buscar asignación activa actual
        const asignacionActiva =
          await repositorio.buscarAsignacionActiva(id);

        // Si ya está asignado al mismo usuario, comportamiento definido sin duplicar registros/eventos
        if (asignacionActiva && asignacionActiva.usuarioAsignadoId === dto.usuarioAsignadoId) {
          // No crear nueva asignación ni nuevo registro de historial; devolver asignación confirmada
          return {
            respuesta: toAsignacionResponse(asignacionActiva),
            debeNotificar: false,
            esReasignacion: false,
            titulo: incidente.titulo,
          };
        }

        // Desactivar asignación activa anterior si existe (conservar trazabilidad)
        if (asignacionActiva) {
          await repositorio.desactivarAsignacion(asignacionActiva.id);
        }

        // Crear nueva asignación activa
        const nuevaAsignacion = await repositorio.crearAsignacion({
          incidenteId: id,
          usuarioAsignadoId: dto.usuarioAsignadoId,
          asignadoPorId: actorId,
          activa: true,
        });

        // Registrar en historial con estado actual, actor y observación descriptiva
        const observacion = asignacionActiva
          ? `Reasignado de ${asignacionActiva.usuarioAsignadoId} a ${dto.usuarioAsignadoId}`
          : `Asignado a ${dto.usuarioAsignadoId}`;
        await repositorio.crearHistorial({
          incidenteId: id,
          estadoId: incidente.estadoId,
          usuarioId: actorId,
          observacion,
        });

        return {
          respuesta: toAsignacionResponse(nuevaAsignacion),
          debeNotificar: true,
          esReasignacion: Boolean(asignacionActiva),
          titulo: incidente.titulo,
        };
      });

    // Emitir notificacion al responsable asignado/reasignado una unica vez tras confirmar la transaccion (#113)
    if (debeNotificar) {
      await this.notificacionesClient.notificarAsignacion({
        incidenteId: id,
        titulo,
        usuarioAsignadoId: dto.usuarioAsignadoId,
        esReasignacion,
      });
    }

    return respuesta;
  }
}
