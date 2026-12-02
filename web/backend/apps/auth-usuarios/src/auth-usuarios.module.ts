import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthUsuariosController } from './presentation/controllers/auth-usuarios.controller';
import { AuthController } from './presentation/controllers/auth.controller';
import { UsuariosController } from './presentation/controllers/usuarios.controller';
import { AuthUsuariosService } from './application/services/auth-usuarios.service';
import { AuthService } from './application/services/auth.service';
import { UsuariosService } from './application/services/usuarios.service';
import { USUARIOS_REPOSITORY } from './application/ports/usuarios.repository.port';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { ACCESS_TOKEN_GENERATOR } from './application/ports/access-token-generator.port';
import { AVATARES_STORAGE } from './application/ports/avatares-storage.port';
import { JwtStrategy } from './infrastructure/security/jwt.strategy';
import { RolesGuard } from './infrastructure/security/roles.guard';
import { InternalServiceGuard } from './infrastructure/security/internal-service.guard';
import { PrismaModule } from './infrastructure/persistence/prisma/prisma.module';
import { PrismaUsuariosRepository } from './infrastructure/persistence/repositories/prisma-usuarios.repository';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher';
import { JwtAccessTokenGenerator } from './infrastructure/security/jwt-access-token-generator';
import { AvatarStorageService } from './infrastructure/storage/avatar-storage.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      global: true,
      secret:
        process.env.JWT_SECRET || 'clave_secreta_super_segura_ojo_ciudadano',
      signOptions: { expiresIn: '1d' },
    }),
  ],
  controllers: [
    AuthUsuariosController,
    AuthController,
    UsuariosController,
  ],
  providers: [
    AuthUsuariosService,
    AuthService,
    UsuariosService,
    PrismaUsuariosRepository,
    {
      provide: USUARIOS_REPOSITORY,
      useExisting: PrismaUsuariosRepository,
    },
    BcryptPasswordHasher,
    {
      provide: PASSWORD_HASHER,
      useExisting: BcryptPasswordHasher,
    },
    JwtAccessTokenGenerator,
    {
      provide: ACCESS_TOKEN_GENERATOR,
      useExisting: JwtAccessTokenGenerator,
    },
    AvatarStorageService,
    {
      provide: AVATARES_STORAGE,
      useExisting: AvatarStorageService,
    },
    JwtStrategy,
    RolesGuard,
    InternalServiceGuard,
  ],
})
export class AuthUsuariosModule {}
