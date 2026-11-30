import { randomUUID } from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { EVIDENCIAS_REPOSITORY } from '../ports/evidencias.repository.port';
import type { EvidenciasRepository } from '../../domain/repositories/evidencias.repository';
import {
  EVIDENCIAS_STORAGE,
  StorageObjectNotFoundError,
} from '../ports/evidencias-storage.port';
import type { EvidenciasStoragePort } from '../ports/evidencias-storage.port';

export const MAX_EVIDENCIA_BYTES = 10 * 1024 * 1024; // 10 MB (límite funcional por fotografía)
export const MAX_UPLOAD_PAYLOAD_BYTES = 12 * 1024 * 1024; // 12 MB (límite técnico de payload HTTP/Multer)

const EXTENSIONES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export interface GuardarEvidenciaInput {
  incidenteId: string;
  archivo: Buffer;
  tipoMime: string;
}

export interface EvidenciaPublicaDto {
  id: string;
  incidenteId: string;
  tipoMime: string;
  tamanoArchivo: number;
  fechaCreacion: Date;
  url: string;
}

export interface UploadedEvidenceFile {
  fieldname?: string;
  originalname?: string;
  mimetype: string;
  buffer: Buffer;
  size?: number;
}

export function toEvidenciaPublica(evidencia: {
  id: string;
  incidenteId: string;
  tipoMime: string;
  tamanoArchivo: number;
  fechaCreacion: Date;
}): EvidenciaPublicaDto {
  return {
    id: evidencia.id,
    incidenteId: evidencia.incidenteId,
    tipoMime: evidencia.tipoMime,
    tamanoArchivo: evidencia.tamanoArchivo,
    fechaCreacion: evidencia.fechaCreacion,
    url: `/evidencias/${evidencia.id}/archivo`,
  };
}

@Injectable()
export class EvidenciasService {
  private readonly logger = new Logger(EvidenciasService.name);

  constructor(
    @Inject(EVIDENCIAS_REPOSITORY)
    private readonly evidenciasRepository: EvidenciasRepository,
    @Inject(EVIDENCIAS_STORAGE)
    private readonly storage: EvidenciasStoragePort,
  ) {}

  extraerArchivoUnico(
    archivos?: UploadedEvidenceFile[],
  ): UploadedEvidenceFile {
    if (!archivos || archivos.length === 0) {
      throw new BadRequestException('Debe adjuntar un archivo de evidencia');
    }
    if (archivos.length > 1) {
      throw new BadRequestException(
        'Solo se permite subir un archivo de evidencia por solicitud',
      );
    }
    const [archivo] = archivos;
    if (!archivo?.buffer) {
      throw new BadRequestException('El archivo de evidencia es inválido');
    }
    return archivo;
  }

  async guardar({ incidenteId, archivo, tipoMime }: GuardarEvidenciaInput) {
    if (!incidenteId?.trim()) {
      throw new BadRequestException('El identificador del incidente es obligatorio');
    }
    const extension = EXTENSIONES[tipoMime];
    if (!extension) {
      throw new BadRequestException('Tipo de archivo no permitido. Use JPEG, PNG o WebP');
    }
    if (!archivo?.length) {
      throw new BadRequestException('El archivo de evidencia está vacío');
    }
    if (archivo.length > MAX_EVIDENCIA_BYTES) {
      throw new PayloadTooLargeException('La evidencia supera el tamaño máximo de 10 MB');
    }

    const incidenteExiste =
      await this.evidenciasRepository.incidenteExiste(incidenteId);
    if (!incidenteExiste) {
      throw new NotFoundException(`Incidente ${incidenteId} no encontrado`);
    }

    const id = randomUUID();
    const claveArchivo = `incidentes/${incidenteId}/${id}.${extension}`;

    // 1) Primero el objeto: si falla, no se crea ningún registro
    try {
      await this.storage.upload(claveArchivo, archivo, tipoMime);
    } catch {
      throw new BadGatewayException('No fue posible almacenar el archivo de evidencia');
    }

    // 2) Luego la metadata; si falla se compensa borrando el objeto
    try {
      return await this.evidenciasRepository.crear({
        id,
        incidenteId,
        claveArchivo,
        tipoMime,
        tamanoArchivo: archivo.length,
      });
    } catch (error) {
      this.logger.error(`Falló el registro de metadata de ${claveArchivo}`, (error as Error).stack);
      await this.compensar(claveArchivo);
      throw new InternalServerErrorException('No fue posible registrar la evidencia');
    }
  }

  async subirEvidencia(input: GuardarEvidenciaInput): Promise<EvidenciaPublicaDto> {
    const creada = await this.guardar(input);
    return toEvidenciaPublica(creada);
  }

  async listarPorIncidente(incidenteId: string): Promise<EvidenciaPublicaDto[]> {
    if (!incidenteId?.trim()) {
      throw new BadRequestException('El identificador del incidente es obligatorio');
    }

    const incidenteExiste =
      await this.evidenciasRepository.incidenteExiste(incidenteId);
    if (!incidenteExiste) {
      throw new NotFoundException(`Incidente ${incidenteId} no encontrado`);
    }

    const evidencias =
      await this.evidenciasRepository.listarPorIncidente(incidenteId);

    return evidencias.map(toEvidenciaPublica);
  }

  async obtenerMetadata(id: string): Promise<EvidenciaPublicaDto> {
    if (!id?.trim()) {
      throw new BadRequestException('El identificador de la evidencia es obligatorio');
    }

    const evidencia = await this.evidenciasRepository.buscarPorId(id);
    if (!evidencia) {
      throw new NotFoundException(`Evidencia ${id} no encontrada`);
    }

    return toEvidenciaPublica(evidencia);
  }

  async obtenerArchivo(id: string, incidenteId?: string) {
    if (!id?.trim()) {
      throw new BadRequestException('El identificador de la evidencia es obligatorio');
    }

    const evidencia = await this.evidenciasRepository.buscarPorId(id);
    if (!evidencia) throw new NotFoundException(`Evidencia ${id} no encontrada`);
    if (incidenteId && evidencia.incidenteId !== incidenteId) {
      throw new NotFoundException(
        `Evidencia ${id} no encontrada para el incidente ${incidenteId}`,
      );
    }

    try {
      const { buffer } = await this.storage.download(evidencia.claveArchivo);
      return { evidencia, archivo: buffer, tipoMime: evidencia.tipoMime };
    } catch (error) {
      if (error instanceof StorageObjectNotFoundError) {
        this.logger.error(`Metadata sin objeto en storage: ${evidencia.claveArchivo}`);
        throw new NotFoundException('El archivo de la evidencia no está disponible');
      }
      throw new BadGatewayException('No fue posible recuperar el archivo de evidencia');
    }
  }

  private async compensar(claveArchivo: string): Promise<void> {
    try {
      await this.storage.remove(claveArchivo);
    } catch {
      this.logger.error(`Objeto huérfano en storage, requiere limpieza manual: ${claveArchivo}`);
    }
  }
}
