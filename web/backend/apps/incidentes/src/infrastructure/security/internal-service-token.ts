import { createHmac } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';

export const INTERNAL_SERVICE_TOKEN_HEADER = 'x-internal-service-token';
const INTERNAL_SERVICE_HMAC_SCOPE = 'ojo-ciudadano:internal-service';

export function buildInternalServiceHeaders(
  configService?: ConfigService,
): Record<string, string> {
  const explicitToken =
    configService?.get<string>('INTERNAL_SERVICE_TOKEN')?.trim() ||
    process.env.INTERNAL_SERVICE_TOKEN?.trim();
  if (explicitToken) {
    return { [INTERNAL_SERVICE_TOKEN_HEADER]: explicitToken };
  }

  const jwtSecret =
    configService?.get<string>('JWT_SECRET')?.trim() ||
    process.env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    return {};
  }

  const derivedToken = createHmac('sha256', jwtSecret)
    .update(INTERNAL_SERVICE_HMAC_SCOPE)
    .digest('hex');

  return { [INTERNAL_SERVICE_TOKEN_HEADER]: derivedToken };
}
