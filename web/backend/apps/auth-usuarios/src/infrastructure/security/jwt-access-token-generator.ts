import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type {
  AccessTokenGenerator,
  AccessTokenPayload,
} from '../../application/ports/access-token-generator.port';

@Injectable()
export class JwtAccessTokenGenerator implements AccessTokenGenerator {
  constructor(private readonly jwtService: JwtService) {}

  generate(payload: AccessTokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload);
  }
}
