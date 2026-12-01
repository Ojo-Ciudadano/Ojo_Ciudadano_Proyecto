export const HTTP_PROXY_PORT = Symbol('HTTP_PROXY_PORT');

export interface HttpProxyForwardOptions {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: BodyInit;
  timeoutMs: number;
}

export interface HttpProxyUpstreamResponse {
  status: number;
  headers?: Record<string, string>;
  contentType: string;
  body: unknown;
}

export interface HttpProxyPort {
  resolveServiceUrl(prefix: string): string | null;
  send(options: HttpProxyForwardOptions): Promise<HttpProxyUpstreamResponse>;
}
