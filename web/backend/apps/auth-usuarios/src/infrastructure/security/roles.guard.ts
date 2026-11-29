import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator';
import { Role } from '../../domain/roles/role.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Si el endpoint no exige ningún rol explícito, permite el paso libre
    if (!requiredRoles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
  throw new UnauthorizedException('Usuario no autenticado.');
   }

    // Soporta tanto 'user.roles' (array) como 'user.rol' (string individual)
   const userRoles: string[] = Array.isArray(user.roles)
  ? user.roles
  : typeof user.rol === 'string'
    ? [user.rol]
    : [];

   const hasRole = requiredRoles.some((role) =>
  userRoles.includes(role),
  );

    if (!hasRole) {
      throw new ForbiddenException('No tienes permisos suficientes para acceder a este recurso.');
    }

    return true;
  }
}
