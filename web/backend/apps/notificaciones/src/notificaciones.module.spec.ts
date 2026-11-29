import { Test, TestingModule } from '@nestjs/testing';

import { NOTIFICACIONES_REPOSITORY } from './application/ports/notificaciones.repository.port';
import { NotificacionesService } from './application/services/notificaciones.service';
import { PrismaNotificacionesRepository } from './infrastructure/persistence/repositories/prisma-notificaciones.repository';
import { NotificacionesModule } from './notificaciones.module';

describe('NotificacionesModule', () => {
  let moduleRef: TestingModule;
  const jwtSecretBeforeTest = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'notificaciones-module-test-secret';
    try {
      moduleRef = await Test.createTestingModule({
        imports: [NotificacionesModule],
      }).compile();
    } finally {
      if (jwtSecretBeforeTest === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = jwtSecretBeforeTest;
      }
    }
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('inyecta el repositorio Prisma detrás del puerto de notificaciones', () => {
    expect(moduleRef.get(NotificacionesService)).toBeInstanceOf(
      NotificacionesService,
    );
    expect(moduleRef.get(NOTIFICACIONES_REPOSITORY)).toBe(
      moduleRef.get(PrismaNotificacionesRepository),
    );
  });
});
