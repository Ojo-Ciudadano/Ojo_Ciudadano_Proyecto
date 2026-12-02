import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { NotificacionesController } from './presentation/controllers/notificaciones.controller';
import { NotificacionesService } from './application/services/notificaciones.service';
import { NOTIFICACIONES_REPOSITORY } from './application/ports/notificaciones.repository.port';
import { PrismaModule } from './infrastructure/persistence/prisma/prisma.module';
import { PrismaNotificacionesRepository } from './infrastructure/persistence/repositories/prisma-notificaciones.repository';
import { JwtAuthGuard } from './infrastructure/security/jwt-auth.guard';
import { InternalServiceGuard } from './infrastructure/security/internal-service.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [NotificacionesController],
  providers: [
    NotificacionesService,
    JwtAuthGuard,
    InternalServiceGuard,
    PrismaNotificacionesRepository,
    {
      provide: NOTIFICACIONES_REPOSITORY,
      useExisting: PrismaNotificacionesRepository,
    },
  ],
})
export class NotificacionesModule {}
