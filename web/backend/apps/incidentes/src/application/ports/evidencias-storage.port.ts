export const EVIDENCIAS_STORAGE = Symbol('EVIDENCIAS_STORAGE');

export class StorageObjectNotFoundError extends Error {
  constructor(public readonly key: string) {
    super(`Objeto no encontrado en el storage: ${key}`);
    this.name = 'StorageObjectNotFoundError';
  }
}

export class StorageOperationError extends Error {
  constructor(
    public readonly operation: string,
    message: string,
  ) {
    super(`Fallo de storage en ${operation}: ${message}`);
    this.name = 'StorageOperationError';
  }
}

export interface EvidenciasStoragePort {
  upload(key: string, body: Buffer, contentType: string): Promise<void>;
  download(key: string): Promise<{ buffer: Buffer; contentType?: string }>;
  remove(key: string): Promise<void>;
}
