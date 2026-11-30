import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  AuthUpstreamResponseError,
  AuthUpstreamUnavailableError,
  type AuthUpstreamPort,
} from '../../application/ports/auth-upstream.port';

@Injectable()
export class HttpAuthUpstreamClient implements AuthUpstreamPort {
  private readonly logger = new Logger(HttpAuthUpstreamClient.name);
  private readonly authServiceUrl: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.authServiceUrl = this.configService.get<string>(
      'AUTH_SERVICE_URL',
      'http://localhost:3001',
    );
  }

  async post<T = unknown>(path: string, body: unknown): Promise<T> {
    const url = `${this.authServiceUrl}${path}`;
    this.logger.log(`Proxied POST ${path} -> ${url}`);

    try {
      const response = await firstValueFrom(
        this.httpService.request<T>({ method: 'POST', url, data: body }),
      );
      return response.data;
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response) {
        throw new AuthUpstreamResponseError(
          axiosError.response.status,
          axiosError.response.data,
        );
      }

      const message =
        axiosError?.message ??
        (error instanceof Error ? error.message : String(error));
      this.logger.error(`No se pudo contactar a auth-usuarios: ${message}`);
      throw new AuthUpstreamUnavailableError(message);
    }
  }
}
