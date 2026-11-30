import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const MAX_PROXY_PAYLOAD_BYTES = 12 * 1024 * 1024;
export const PROXY_TIMEOUT_MS = 30_000;

const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'content-length',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'expect',
  'te',
  'trailer',
  'upgrade',
]);

export interface ProxyRequest {
  method?: string;
  path: string;
  query?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  body?: unknown;
  payloadTooLarge?: boolean;
}

export interface ProxyResponse {
  status: number;
  headers?: Record<string, string>;
  contentType: string;
  body: unknown;
}

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);

  constructor(@Optional() private readonly configService?: ConfigService) {}

  getServiceUrl(prefix: string): string | null {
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

  async forward(req: ProxyRequest): Promise<ProxyResponse> {
    const rawPath = req.path;
    const normalizedPath = rawPath.replace(/^\/?api\/v1\/?/, '');
    const prefix = normalizedPath.split('/')[0];

    const targetBaseUrl = this.getServiceUrl(prefix);
    if (!targetBaseUrl) {
      return {
        status: 404,
        contentType: 'application/json',
        body: {
          statusCode: 404,
          timestamp: new Date().toISOString(),
          path: rawPath,
          error: 'Not Found',
          message: `Servicio no configurado para la ruta: ${prefix}`,
        },
      };
    }

    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) {
            searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    }
    const serializedQuery = searchParams.toString();
    const queryString = serializedQuery ? `?${serializedQuery}` : '';
    const targetUrl = `${targetBaseUrl.replace(/\/+$/, '')}/${normalizedPath}${queryString}`;

    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(req.headers ?? {})) {
      if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        continue;
      }
      if (typeof value === 'string') {
        headers[key] = value;
      } else if (Array.isArray(value)) {
        headers[key] = value.join(', ');
      }
    }

    const method = (req.method ?? 'GET').toUpperCase();
    const isMutation = ['POST', 'PUT', 'PATCH'].includes(method);
    const requestContentType = (headers['content-type'] ?? '').toLowerCase();
    const isBinaryOrMultipart =
      requestContentType.includes('multipart/form-data') ||
      requestContentType.includes('application/octet-stream') ||
      requestContentType.startsWith('image/');

    let bodyContent: BodyInit | undefined;

    if (isMutation) {
      if (req.payloadTooLarge) {
        return this.payloadTooLarge(rawPath);
      }

      if (Buffer.isBuffer(req.body)) {
        if (req.body.length > MAX_PROXY_PAYLOAD_BYTES) {
          return this.payloadTooLarge(rawPath);
        }
        bodyContent = new Uint8Array(req.body);
      } else if (isBinaryOrMultipart) {
        bodyContent =
          req.body instanceof Uint8Array ? new Uint8Array(req.body) : undefined;
      } else {
        if (!headers['content-type']) {
          headers['content-type'] = 'application/json';
        }
        if (
          req.body &&
          typeof req.body === 'object' &&
          Object.keys(req.body).length > 0
        ) {
          bodyContent = JSON.stringify(req.body);
        }
      }
    }

    try {
      const response = await fetch(targetUrl, {
        method,
        headers,
        body: bodyContent,
        signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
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
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.error(`Error reenviando solicitud a ${targetUrl}: ${message}`);
      return {
        status: 503,
        contentType: 'application/json',
        body: {
          statusCode: 503,
          timestamp: new Date().toISOString(),
          path: rawPath,
          error: 'Service Unavailable',
          message: `Microservicio ${prefix} no disponible en ${targetBaseUrl}`,
        },
      };
    }
  }

  private payloadTooLarge(path: string): ProxyResponse {
    return {
      status: 413,
      contentType: 'application/json',
      body: {
        statusCode: 413,
        timestamp: new Date().toISOString(),
        path,
        error: 'Payload Too Large',
        message: 'El archivo o carga útil supera el tamaño máximo permitido de 12 MB',
      },
    };
  }
}
