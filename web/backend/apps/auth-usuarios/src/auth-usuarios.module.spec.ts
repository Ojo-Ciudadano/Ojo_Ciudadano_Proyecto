import { Test, TestingModule } from '@nestjs/testing';

import { ACCESS_TOKEN_GENERATOR } from './application/ports/access-token-generator.port';
import { AVATARES_STORAGE } from './application/ports/avatares-storage.port';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { USUARIOS_REPOSITORY } from './application/ports/usuarios.repository.port';
import { AuthUsuariosModule } from './auth-usuarios.module';
import { PrismaService } from './infrastructure/persistence/prisma/prisma.service';
import { PrismaUsuariosRepository } from './infrastructure/persistence/repositories/prisma-usuarios.repository';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher';
import { JwtAccessTokenGenerator } from './infrastructure/security/jwt-access-token-generator';
import { AvatarStorageService } from './infrastructure/storage/avatar-storage.service';

describe('AuthUsuariosModule', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AuthUsuariosModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('registra los adaptadores detrás de los puertos de aplicación', () => {
    expect(moduleRef.get(USUARIOS_REPOSITORY)).toBe(
      moduleRef.get(PrismaUsuariosRepository),
    );
    expect(moduleRef.get(PASSWORD_HASHER)).toBe(
      moduleRef.get(BcryptPasswordHasher),
    );
    expect(moduleRef.get(ACCESS_TOKEN_GENERATOR)).toBe(
      moduleRef.get(JwtAccessTokenGenerator),
    );
    expect(moduleRef.get(AVATARES_STORAGE)).toBe(
      moduleRef.get(AvatarStorageService),
    );
  });
});
