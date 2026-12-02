import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  INTERNAL_SERVICE_TOKEN_HEADER,
  InternalServiceGuard,
  resolveInternalServiceToken,
} from './internal-service.guard';

function buildContext(headers: Record<string, string | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('InternalServiceGuard (auth-usuarios)', () => {
  const originalInternal = process.env.INTERNAL_SERVICE_TOKEN;
  const originalJwt = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalInternal === undefined) {
      delete process.env.INTERNAL_SERVICE_TOKEN;
    } else {
      process.env.INTERNAL_SERVICE_TOKEN = originalInternal;
    }

    if (originalJwt === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwt;
    }
  });

  it('acepta el token derivado de JWT_SECRET cuando coincide exactamente', () => {
    delete process.env.INTERNAL_SERVICE_TOKEN;
    process.env.JWT_SECRET = 'jwt-secreto-compartido';

    const configService = {
      get: (key: string) => (key === 'JWT_SECRET' ? 'jwt-secreto-compartido' : undefined),
    } as unknown as ConfigService;

    const guard = new InternalServiceGuard(configService);
    const token = resolveInternalServiceToken(configService)!;

    expect(
      guard.canActivate(buildContext({ [INTERNAL_SERVICE_TOKEN_HEADER]: token })),
    ).toBe(true);
  });

  it('rechaza con 401 cuando falta el header o el token no coincide', () => {
    const configService = {
      get: (key: string) =>
        key === 'INTERNAL_SERVICE_TOKEN' ? 'token-interno-fijo' : undefined,
    } as unknown as ConfigService;

    const guard = new InternalServiceGuard(configService);

    expect(() => guard.canActivate(buildContext({}))).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(
        buildContext({ [INTERNAL_SERVICE_TOKEN_HEADER]: 'token-incorrecto' }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('falla cerrado con 403 si no existe INTERNAL_SERVICE_TOKEN ni JWT_SECRET', () => {
    delete process.env.INTERNAL_SERVICE_TOKEN;
    delete process.env.JWT_SECRET;

    const guard = new InternalServiceGuard();

    expect(() =>
      guard.canActivate(
        buildContext({ [INTERNAL_SERVICE_TOKEN_HEADER]: 'cualquiera' }),
      ),
    ).toThrow(ForbiddenException);
  });
});
