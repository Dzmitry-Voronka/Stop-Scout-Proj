import type * as Bcrypt from 'bcryptjs';
import type { BcryptPasswordHasher } from '.././BcryptPasswordHasher';

// Hermes (the engine in React Native) has no Web Crypto and no Node "crypto" module. These tests
// take both away, then check that bcryptjs fails by itself and works with our hasher.
// This proves the fallback wiring; the phone's real random source is checked on the device.
type HasherClass = typeof BcryptPasswordHasher;

// Loads fresh copies of the modules, so the random fallback of one test never leaks into another.
function loadFreshModules(): { bcrypt: typeof Bcrypt; Hasher: HasherClass } {
  let modules: { bcrypt: typeof Bcrypt; Hasher: HasherClass } | undefined;
  jest.isolateModules(() => {
    modules = {
      bcrypt: jest.requireActual<typeof Bcrypt>('bcryptjs'),
      Hasher: jest.requireActual<{ BcryptPasswordHasher: HasherClass }>('.././BcryptPasswordHasher')
        .BcryptPasswordHasher,
    };
  });
  if (modules === undefined) {
    throw new Error('Modules were not loaded');
  }
  return modules;
}

describe('without any crypto module (like Hermes)', () => {
  const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

  beforeEach(() => {
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    jest.doMock('crypto', () => ({ __esModule: true, default: undefined }));
  });

  afterEach(() => {
    if (originalCrypto) {
      Object.defineProperty(globalThis, 'crypto', originalCrypto);
    } else {
      delete (globalThis as { crypto?: unknown }).crypto;
    }
    jest.dontMock('crypto');
  });

  it('bcryptjs alone cannot even create a salt', async () => {
    const { bcrypt } = loadFreshModules();

    await expect(bcrypt.genSalt(10)).rejects.toThrow(
      'Neither WebCryptoAPI nor a crypto module is available',
    );
  });

  it('works with our hasher, which supplies the random bytes', async () => {
    const { Hasher } = loadFreshModules();
    const randomBytes = jest.fn((length: number) =>
      Array.from({ length }, (_, i) => (i * 7) % 256),
    );
    const hasher = new Hasher(randomBytes);

    const hash = await hasher.hash('secret');

    expect(hash).toMatch(/^\$2[aby]\$10\$/);
    expect(randomBytes).toHaveBeenCalledWith(16);
    expect(await hasher.verify('secret', hash)).toBe(true);
    expect(await hasher.verify('wrong', hash)).toBe(false);
  });
});
