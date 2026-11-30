import { JwtService } from '@nestjs/jwt';

import { JwtAccessTokenGenerator } from './jwt-access-token-generator';

describe('JwtAccessTokenGenerator', () => {
  it('conserva los claims y la expiración de un día', async () => {
    const jwtService = new JwtService({
      secret: 'test-secret',
      signOptions: { expiresIn: '1d' },
    });
    const generator = new JwtAccessTokenGenerator(jwtService);
    const payload = {
      sub: 'user-id',
      email: 'user@example.cl',
      roles: ['ADMIN'],
    };

    const token = await generator.generate(payload);
    const decoded = await jwtService.verifyAsync(token);

    expect(decoded).toMatchObject(payload);
    expect(decoded.exp - decoded.iat).toBe(86_400);
  });
});
