import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateNotificacionesMasivasDto {
  @ApiProperty({
    description: 'UUIDs de los usuarios destinatarios',
    type: [String],
    format: 'uuid',
  })
  @IsArray({ message: 'usuarioIds debe ser un arreglo' })
  @ArrayNotEmpty({ message: 'usuarioIds no puede estar vacío' })
  @IsUUID('all', { each: true, message: 'Cada usuarioId debe ser un UUID válido' })
  usuarioIds!: string[];

  @ApiProperty({
    description: 'UUID del incidente relacionado',
    format: 'uuid',
  })
  @IsNotEmpty({ message: 'El id de incidente es requerido' })
  @IsUUID('all', { message: 'El id de incidente debe ser un UUID válido' })
  incidenteId!: string;

  @ApiProperty({
    description: 'Mensaje de la notificación',
  })
  @IsNotEmpty({ message: 'El mensaje de notificacion es requerido' })
  @IsString({ message: 'El mensaje debe ser una cadena de texto' })
  mensaje!: string;
}

export class CreateNotificacionesMasivasResponseDto {
  @ApiProperty({ description: 'Cantidad de notificaciones creadas' })
  creadas!: number;
}
