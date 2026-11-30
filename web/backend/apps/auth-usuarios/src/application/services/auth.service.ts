import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ACCESS_TOKEN_GENERATOR } from '../ports/access-token-generator.port';
import type { AccessTokenGenerator } from '../ports/access-token-generator.port';
import { PASSWORD_HASHER } from '../ports/password-hasher.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import { UsuariosService } from './usuarios.service';
import { CreateUsuarioDto } from '../dto/create-usuario.dto';
import { LoginDto } from '../dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasher,
    @Inject(ACCESS_TOKEN_GENERATOR)
    private readonly accessTokenGenerator: AccessTokenGenerator,
  ) {}

  async register(dto: CreateUsuarioDto) {
    const existente = await this.usuariosService.findByEmail(dto.email);
    if (existente) {
      throw new ConflictException('Ya existe una cuenta con ese correo');
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);

    const usuario = await this.usuariosService.create({
      nombre: dto.nombre,
      email: dto.email,
      passwordHash,
      telefono: dto.telefono,
    });

    const { passwordHash: _omit, ...usuarioSinPassword } = usuario;
    return usuarioSinPassword;
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const usuario = await this.usuariosService.findByEmailConRoles(email);

    if (!usuario) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const isPasswordValid = await this.passwordHasher.verify(
      password,
      usuario.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const listaRoles = usuario.roles.map((relacion) => relacion.rol.nombre);

    const payload = {
      sub: usuario.id,
      email: usuario.email,
      roles: listaRoles,
    };

    return {
      access_token: await this.accessTokenGenerator.generate(payload),
      token_type: 'Bearer',
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        roles: listaRoles,
      },
    };
  }
}
