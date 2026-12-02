import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export const TELEFONO_PERFIL_REGEX = /^(?=(?:.*\d){7,15})\+?[0-9\s\-()]{7,20}$/;

export class UpdatePerfilDto {
  @ApiPropertyOptional({
    description: 'Nombre completo actualizado del usuario (1 a 120 caracteres)',
    minLength: 1,
    maxLength: 120,
    example: 'Camila Soto Riquelme',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  @MaxLength(120, { message: 'El nombre no puede superar los 120 caracteres' })
  nombre?: string;

  @ApiPropertyOptional({
    description:
      'Teléfono de contacto del usuario (7 a 20 caracteres numéricos válidos). Enviar null o cadena vacía para eliminar el teléfono guardado.',
    type: String,
    nullable: true,
    pattern: TELEFONO_PERFIL_REGEX.source,
    example: '+56987654321',
  })
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsString({ message: 'El telefono debe ser una cadena de texto' })
  @Matches(TELEFONO_PERFIL_REGEX, {
    message:
      'El telefono debe tener un formato valido (7 a 20 caracteres numericos)',
  })
  telefono?: string | null;
}
