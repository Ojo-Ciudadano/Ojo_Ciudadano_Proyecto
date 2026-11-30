import { BadRequestException, ValidationPipe } from '@nestjs/common';

import { UpdatePasswordDto } from './update-password.dto';
import { UpdatePerfilDto } from './update-perfil.dto';

describe('DTOs de perfil y contraseña (#325)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  describe('UpdatePerfilDto', () => {
    it('normaliza nombre y teléfono válidos', async () => {
      const dto = (await pipe.transform(
        {
          nombre: '  Camila Soto Riquelme  ',
          telefono: '  +56987654321  ',
        },
        { type: 'body', metatype: UpdatePerfilDto },
      )) as UpdatePerfilDto;

      expect(dto.nombre).toBe('Camila Soto Riquelme');
      expect(dto.telefono).toBe('+56987654321');
    });

    it('acepta telefono null o cadena vacía para limpiar el teléfono guardado', async () => {
      const conVacio = (await pipe.transform(
        { telefono: '   ' },
        { type: 'body', metatype: UpdatePerfilDto },
      )) as UpdatePerfilDto;
      expect(conVacio.telefono).toBeNull();

      const conNull = (await pipe.transform(
        { telefono: null },
        { type: 'body', metatype: UpdatePerfilDto },
      )) as UpdatePerfilDto;
      expect(conNull.telefono).toBeNull();
    });

    it.each([
      ['nombre con solo espacios', { nombre: '   ' }],
      ['nombre mayor a 120 caracteres', { nombre: 'A'.repeat(121) }],
      ['telefono con letras', { telefono: 'abc-12345' }],
      ['telefono sin digitos reales', { telefono: '-------' }],
      ['telefono solo parentesis', { telefono: '(((((((' }],
      ['telefono demasiado corto', { telefono: '12345' }],
      ['campo no permitido roles', { nombre: 'Camila', roles: ['ADMIN'] }],
      ['campo no permitido email', { email: 'nuevo@ejemplo.com' }],
    ])('rechaza con 400 cuando falla la validación: %s', async (_caso, body) => {
      await expect(
        pipe.transform(body, { type: 'body', metatype: UpdatePerfilDto }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('UpdatePasswordDto', () => {
    it('acepta passwordActual y nuevaPassword válidas', async () => {
      const dto = (await pipe.transform(
        {
          passwordActual: 'Actual123!',
          nuevaPassword: 'NuevaClave456!',
        },
        { type: 'body', metatype: UpdatePasswordDto },
      )) as UpdatePasswordDto;

      expect(dto.passwordActual).toBe('Actual123!');
      expect(dto.nuevaPassword).toBe('NuevaClave456!');
    });

    it.each([
      ['falta passwordActual', { nuevaPassword: 'NuevaClave456!' }],
      ['passwordActual vacía', { passwordActual: '', nuevaPassword: 'NuevaClave456!' }],
      ['nuevaPassword corta (<6)', { passwordActual: 'Actual123!', nuevaPassword: '12345' }],
      ['nuevaPassword >128', { passwordActual: 'Actual123!', nuevaPassword: 'A'.repeat(129) }],
      [
        'campo adicional no permitido',
        { passwordActual: 'Actual123!', nuevaPassword: 'NuevaClave456!', rol: 'ADMIN' },
      ],
    ])('rechaza con 400 cuando falla la validación: %s', async (_caso, body) => {
      await expect(
        pipe.transform(body, { type: 'body', metatype: UpdatePasswordDto }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
