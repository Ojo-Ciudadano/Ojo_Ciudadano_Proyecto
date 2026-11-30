import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ApiGatewayModule } from './api-gateway.module';
import { AUTH_UPSTREAM_PORT } from './application/ports/auth-upstream.port';
import { HTTP_PROXY_PORT } from './application/ports/http-proxy.port';
import { HttpAuthUpstreamClient } from './infrastructure/clients/http-auth-upstream.client';
import { FetchHttpProxyClient } from './infrastructure/clients/fetch-http-proxy.client';

describe('ApiGatewayModule', () => {
  let moduleRef: TestingModule;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret-api-gateway-module';
    moduleRef = await Test.createTestingModule({
      imports: [ApiGatewayModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: jest.fn((_key: string, defaultValue?: string) => defaultValue),
        getOrThrow: jest.fn(() => 'test-secret-api-gateway-module'),
      })
      .compile();
  });

  afterAll(async () => {
    await moduleRef?.close();
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('registra los adaptadores HTTP detrás de los puertos de aplicación', () => {
    expect(moduleRef.get(AUTH_UPSTREAM_PORT)).toBe(
      moduleRef.get(HttpAuthUpstreamClient),
    );
    expect(moduleRef.get(HTTP_PROXY_PORT)).toBe(
      moduleRef.get(FetchHttpProxyClient),
    );
  });
});
