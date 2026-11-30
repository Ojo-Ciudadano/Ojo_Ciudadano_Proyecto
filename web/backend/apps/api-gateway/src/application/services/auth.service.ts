import { HttpException, Inject, Injectable } from '@nestjs/common';
import {
  AUTH_UPSTREAM_PORT,
  AuthUpstreamResponseError,
  AuthUpstreamUnavailableError,
  type AuthUpstreamPort,
} from '../ports/auth-upstream.port';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';

/**
 * NO contiene lógica de negocio de autenticación
 * (eso vive en auth-usuarios). Delega el transporte HTTP al puerto
 * `AUTH_UPSTREAM_PORT` y traduce errores de upstream a `HttpException`.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_UPSTREAM_PORT)
    private readonly authUpstream: AuthUpstreamPort,
  ) {}

  async register(dto: RegisterDto) {
    return this.forward('/auth/register', dto);
  }

  async login(dto: LoginDto) {
    return this.forward('/auth/login', dto);
  }

  private async forward(path: string, body: unknown) {
    try {
      return await this.authUpstream.post(path, body);
    } catch (error) {
      if (error instanceof AuthUpstreamResponseError) {
        throw new HttpException(
          error.data ?? 'Error en auth-usuarios',
          error.status,
        );
      }

      if (error instanceof AuthUpstreamUnavailableError) {
        throw new HttpException('Auth service no disponible', 502);
      }

      throw new HttpException('Auth service no disponible', 502);
    }
  }
}
