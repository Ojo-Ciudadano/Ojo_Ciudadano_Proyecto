import { ApiProperty } from '@nestjs/swagger';

export class AvatarUploadResponseDto {
  @ApiProperty({
    description:
      'Ruta relativa a /api/v1 para consultar la fotografía de perfil del usuario autenticado',
    example: '/usuarios/me/avatar',
  })
  avatar!: string;

  @ApiProperty({
    description: 'Tipo MIME validado de la imagen almacenada',
    enum: ['image/jpeg', 'image/png', 'image/webp'],
    example: 'image/jpeg',
  })
  tipoMime!: string;

  @ApiProperty({
    description: 'Tamaño del archivo en bytes (máximo 5 MB)',
    example: 184320,
  })
  tamanoArchivo!: number;
}
