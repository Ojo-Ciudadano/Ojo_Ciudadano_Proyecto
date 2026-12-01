export interface RolEntity {
  id: string;
  nombre: string;
}

export interface UsuarioRolEntity {
  usuarioId: string;
  rolId: string;
  rol?: RolEntity;
}

export interface UsuarioEntity {
  id: string;
  nombre: string;
  email: string;
  passwordHash: string;
  telefono: string | null;
  avatar?: string | null;
  fechaRegistro: Date;
  roles?: UsuarioRolEntity[];
}

export interface UsuarioAutenticacionEntity extends UsuarioEntity {
  roles: Array<UsuarioRolEntity & { rol: RolEntity }>;
}

export interface UsuarioConRolesEntity {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  roles: Array<{ rol: RolEntity }>;
}

export type UsuarioRolesEntity = Pick<
  UsuarioConRolesEntity,
  'id' | 'roles'
>;

export type UsuarioCredencialesEntity = Pick<
  UsuarioEntity,
  'id' | 'passwordHash'
>;

export interface ActualizarPerfilUsuarioData {
  nombre?: string;
  telefono?: string | null;
}

export type UsuarioPublicEntity = Omit<
  UsuarioEntity,
  'passwordHash' | 'roles' | 'avatar'
> & {
  roles: string[];
};

export type UsuarioPerfilEntity = UsuarioPublicEntity & {
  avatar: string | null;
};
