export const AVATARES_STORAGE = Symbol('AVATARES_STORAGE');

export class AvatarObjectNotFoundError extends Error {
  constructor(public readonly key: string) {
    super(`Avatar no encontrado en el storage: ${key}`);
    this.name = 'AvatarObjectNotFoundError';
  }
}

export class AvatarStorageOperationError extends Error {
  constructor(
    public readonly operation: string,
    message: string,
  ) {
    super(`Fallo de storage de avatares en ${operation}: ${message}`);
    this.name = 'AvatarStorageOperationError';
  }
}

export interface AvataresStoragePort {
  upload(key: string, body: Buffer, contentType: string): Promise<void>;
  download(key: string): Promise<{ buffer: Buffer; contentType?: string }>;
  remove(key: string): Promise<void>;
}
