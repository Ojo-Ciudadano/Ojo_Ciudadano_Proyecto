export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: string[];
}

export interface AccessTokenGenerator {
  generate(payload: AccessTokenPayload): Promise<string>;
}

export const ACCESS_TOKEN_GENERATOR = Symbol('ACCESS_TOKEN_GENERATOR');
