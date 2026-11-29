import bcrypt from 'bcryptjs';

import { BcryptPasswordHasher } from './bcrypt-password-hasher';

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher();
  const password = 'legacy-password-for-test';

  it('mantiene el coste 10 y verifica los hashes generados con el método anterior', async () => {
    const hashNuevo = await hasher.hash(password);
    const hashAnterior = bcrypt.hashSync(password, 10);

    expect(hashNuevo).toMatch(/^\$2[aby]\$10\$/);
    await expect(hasher.verify(password, hashNuevo)).resolves.toBe(true);
    await expect(hasher.verify(password, hashAnterior)).resolves.toBe(true);
  });
});
