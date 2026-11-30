export const AUTH_UPSTREAM_PORT = Symbol('AUTH_UPSTREAM_PORT');

export class AuthUpstreamResponseError extends Error {
  constructor(
    public readonly status: number,
    public readonly data: unknown,
  ) {
    super(`Auth upstream respondió con estado HTTP ${status}`);
    this.name = 'AuthUpstreamResponseError';
  }
}

export class AuthUpstreamUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthUpstreamUnavailableError';
  }
}

export interface AuthUpstreamPort {
  post<T = unknown>(path: string, body: unknown): Promise<T>;
}
