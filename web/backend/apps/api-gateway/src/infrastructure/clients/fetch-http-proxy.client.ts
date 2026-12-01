import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  HttpProxyForwardOptions,
  HttpProxyPort,
  HttpProxyUpstreamResponse,
} from '../../application/ports/http-proxy.port';

@Injectable()
export class FetchHttpProxyClient implements HttpProxyPort {
  constructor(@Optional() private readonly configService?: ConfigService) {}

  resolveServiceUrl(prefix: string): string | null {
    switch (prefix) {
      case 'auth':
      case 'usuarios':
      case 'roles':
        return (
          this.configService?.get<string>('AUTH_SERVICE_URL') ??
          process.env.AUTH_SERVICE_URL ??
          'http://localhost:3001'
        );
      case 'incidentes':
      case 'categorias':
      case 'evidencias':
        return (
          this.configService?.get<string>('INCIDENTES_SERVICE_URL') ??
          process.env.INCIDENTES_SERVICE_URL ??
          'http://localhost:3002'
        );
      case 'notificaciones':
        return (
          this.configService?.get<string>('NOTIFICACIONES_SERVICE_URL') ??
          process.env.NOTIFICACIONES_SERVICE_URL ??
          'http://localhost:3003'
        );
      default:
        return null;
    }
  }

  async send(
    options: HttpProxyForwardOptions,
  ): Promise<HttpProxyUpstreamResponse> {
    const response = await fetch(options.url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      signal: AbortSignal.timeout(options.timeoutMs),
    });

    const responseContentType = response.headers.get('content-type') ?? '';
    if (responseContentType.includes('application/json')) {
      return {
        status: response.status,
        contentType: responseContentType,
        body: await response.json(),
      };
    }

    if (
      responseContentType.startsWith('image/') ||
      responseContentType.includes('application/octet-stream')
    ) {
      const responseHeaders: Record<string, string> = {
        'Content-Type': responseContentType,
      };
      const contentLength = response.headers.get('content-length');
      if (contentLength) {
        responseHeaders['Content-Length'] = contentLength;
      }
      const cacheControl = response.headers.get('cache-control');
      if (cacheControl) {
        responseHeaders['Cache-Control'] = cacheControl;
      }
      const xContentTypeOptions = response.headers.get(
        'x-content-type-options',
      );
      if (xContentTypeOptions) {
        responseHeaders['X-Content-Type-Options'] = xContentTypeOptions;
      }
      const contentSecurityPolicy = response.headers.get(
        'content-security-policy',
      );
      if (contentSecurityPolicy) {
        responseHeaders['Content-Security-Policy'] = contentSecurityPolicy;
      }
      return {
        status: response.status,
        headers: responseHeaders,
        contentType: responseContentType,
        body: Buffer.from(await response.arrayBuffer()),
      };
    }

    return {
      status: response.status,
      contentType: responseContentType,
      body: await response.text(),
    };
  }
}
