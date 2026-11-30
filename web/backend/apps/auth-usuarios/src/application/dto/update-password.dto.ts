import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdatePasswordDto {
  @ApiProperty({
    description: 'Contraseña actual del usuario autenticado',
    example: 'ClaveActual123!',
  })
  @IsString({ message: 'La contraseña actual debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña actual es requerida' })
  passwordActual!: string;

  @ApiProperty({
    description: 'Nueva contraseña del usuario (entre 6 y 128 caracteres)',
    minLength: 6,
    maxLength: 128,
    example: 'NuevaClaveSegura456!',
  })
  @IsString({ message: 'La nueva contraseña debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La nueva contraseña es requerida' })
  @MinLength(6, {
    message: 'La nueva contraseña debe tener al menos 6 caracteres',
  })
  @MaxLength(128, {
    message: 'La nueva contraseña no puede superar los 128 caracteres',
  })
  nuevaPassword!: string;
}

export class UpdatePasswordResponseDto {
  @ApiProperty({
    description: 'Confirmación del cambio de contraseña',
    example: 'Contraseña actualizada correctamente.',
  })
  message!: string;
}
