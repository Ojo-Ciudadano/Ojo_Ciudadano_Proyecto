import { Module } from '@nestjs/common';
import { EVIDENCIAS_STORAGE } from '../../application/ports/evidencias-storage.port';
import { StorageService } from './storage.service';

@Module({
  providers: [
    StorageService,
    {
      provide: EVIDENCIAS_STORAGE,
      useExisting: StorageService,
    },
  ],
  exports: [StorageService, EVIDENCIAS_STORAGE],
})
export class StorageModule {}