import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  HTTP_PROXY_PORT,
  type HttpProxyPort,
} from '../ports/http-proxy.port';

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

  constructor(
    @Inject(HTTP_PROXY_PORT)
    private readonly httpProxy: HttpProxyPort,
  ) {}

  getServiceUrl(prefix: string): string | null {
    return this.httpProxy.resolveServiceUrl(prefix);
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
      return await this.httpProxy.send({
        url: targetUrl,
        method,
        headers,
        body: bodyContent,
        timeoutMs: PROXY_TIMEOUT_MS,
      });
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
          message: `El servicio ${prefix} no se encuentra disponible temporalmente`,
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
