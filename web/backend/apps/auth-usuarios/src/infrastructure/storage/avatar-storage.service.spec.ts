import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AvatarStorageService,
  normalizeSupabaseUrl,
} from './avatar-storage.service';

describe('AvatarStorageService (#325)', () => {
  it('normaliza la URL de Supabase quitando /rest/v1 y barras finales', () => {
    expect(
      normalizeSupabaseUrl('https://proyecto.supabase.co/rest/v1/'),
    ).toBe('https://proyecto.supabase.co');
    expect(normalizeSupabaseUrl('  https://proyecto.supabase.co/// ')).toBe(
      'https://proyecto.supabase.co',
    );
  });

  it('inicia deshabilitado sin lanzar error y responde 503 si faltan variables', async () => {
    const config = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as ConfigService;

    const storage = new AvatarStorageService(config);

    await expect(
      storage.upload('avatars/u1/a.jpg', Buffer.from('x'), 'image/jpeg'),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(storage.download('avatars/u1/a.jpg')).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.remove('avatars/u1/a.jpg')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
