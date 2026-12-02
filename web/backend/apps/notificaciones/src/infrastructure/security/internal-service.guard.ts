import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

export const INTERNAL_SERVICE_TOKEN_HEADER = 'x-internal-service-token';
const INTERNAL_SERVICE_HMAC_SCOPE = 'ojo-ciudadano:internal-service';

export function resolveInternalServiceToken(
  configService?: ConfigService,
): string | null {
  const explicitToken =
    configService?.get<string>('INTERNAL_SERVICE_TOKEN')?.trim() ||
    process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (explicitToken) {
    return explicitToken;
  }

  const jwtSecret =
    configService?.get<string>('JWT_SECRET')?.trim() ||
    process.env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    return null;
  }

  return createHmac('sha256', jwtSecret)
    .update(INTERNAL_SERVICE_HMAC_SCOPE)
    .digest('hex');
}

@Injectable()
export class InternalServiceGuard implements CanActivate {
  constructor(@Optional() private readonly configService?: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expectedToken = resolveInternalServiceToken(this.configService);
    if (!expectedToken) {
      throw new ForbiddenException(
        'Autenticación interna de microservicios no configurada',
      );
    }

    const request = context.switchToHttp().getRequest<Request>();
    const rawHeader = request.headers[INTERNAL_SERVICE_TOKEN_HEADER];
    const receivedToken = Array.isArray(rawHeader)
      ? rawHeader[0]?.trim()
      : rawHeader?.trim();

    if (!receivedToken) {
      throw new UnauthorizedException(
        'Se requiere token interno de microservicio válido',
      );
    }

    const receivedBuffer = Buffer.from(receivedToken, 'utf8');
    const expectedBuffer = Buffer.from(expectedToken, 'utf8');

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException(
        'Token interno de microservicio inválido',
      );
    }

    return true;
  }
}
