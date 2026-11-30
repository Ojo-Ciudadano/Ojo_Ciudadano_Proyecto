import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import {
  AvatarObjectNotFoundError,
  AvatarStorageOperationError,
  type AvataresStoragePort,
} from '../../application/ports/avatares-storage.port';

export {
  AvatarObjectNotFoundError,
  AvatarStorageOperationError,
} from '../../application/ports/avatares-storage.port';

export function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

@Injectable()
export class AvatarStorageService implements AvataresStoragePort {
  private readonly logger = new Logger(AvatarStorageService.name);
  private readonly client: SupabaseClient | null = null;
  private readonly bucket: string | null = null;

  constructor(config: ConfigService) {
    try {
      const rawUrl = config.get<string>('SUPABASE_URL');
      const key = config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
      const bucket = config.get<string>('SUPABASE_BUCKET_AVATARS');

      if (!rawUrl || !key || !bucket) {
        this.logger.warn(
          'Faltan variables de entorno de Supabase para avatares. AvatarStorageService iniciará deshabilitado.',
        );
        return;
      }

      const url = normalizeSupabaseUrl(rawUrl);
      this.client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.bucket = bucket;

      this.logger.log('AvatarStorageService inicializado correctamente.');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido';
      this.logger.warn(
        `Fallo al inicializar cliente Supabase de avatares: ${message}. El servicio iniciará deshabilitado.`,
      );
    }
  }

  private requireClient(): { client: SupabaseClient; bucket: string } {
    if (!this.client || !this.bucket) {
      throw new ServiceUnavailableException(
        'El servicio de almacenamiento de avatares no está disponible temporalmente.',
      );
    }
    return { client: this.client, bucket: this.bucket };
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<void> {
    const { client, bucket } = this.requireClient();
    try {
      const { error } = await client.storage
        .from(bucket)
        .upload(key, body, { contentType, upsert: false });
      if (error) {
        throw error;
      }
    } catch (error) {
      throw this.wrap('upload', error);
    }
  }

  async download(
    key: string,
  ): Promise<{ buffer: Buffer; contentType?: string }> {
    const { client, bucket } = this.requireClient();
    let result;
    try {
      result = await client.storage.from(bucket).download(key);
    } catch (error) {
      throw this.wrap('download', error);
    }

    if (result.error) {
      if (this.isNotFound(result.error)) {
        throw new AvatarObjectNotFoundError(key);
      }
      throw this.wrap('download', result.error);
    }

    try {
      const buffer = Buffer.from(await result.data.arrayBuffer());
      return { buffer, contentType: result.data.type || undefined };
    } catch (error) {
      throw this.wrap('download', error);
    }
  }

  async remove(key: string): Promise<void> {
    const { client, bucket } = this.requireClient();
    try {
      const { error } = await client.storage.from(bucket).remove([key]);
      if (error) {
        throw error;
      }
    } catch (error) {
      throw this.wrap('remove', error);
    }
  }

  private isNotFound(error: unknown): boolean {
    const e = error as {
      status?: number;
      statusCode?: string | number;
      message?: string;
    };
    return (
      e.status === 404 ||
      String(e.statusCode) === '404' ||
      /not found/i.test(e.message ?? '')
    );
  }

  private wrap(operation: string, error: unknown): AvatarStorageOperationError {
    const message =
      error instanceof Error ? error.message : 'error desconocido';
    this.logger.error(`AvatarStorage ${operation} falló: ${message}`);
    return new AvatarStorageOperationError(operation, message);
  }
}
