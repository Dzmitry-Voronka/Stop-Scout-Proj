import * as Crypto from 'expo-crypto';
import { ExpoCryptoIdGenerator } from '.././ExpoCryptoIdGenerator';

// expo-crypto is native code that is not available in Jest, so it is replaced here.
// These tests prove the adapter asks it for a fresh UUID each time; the real UUIDs are checked
// on the device.
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));

describe('ExpoCryptoIdGenerator', () => {
  it('returns the UUID from expo-crypto', () => {
    jest.mocked(Crypto.randomUUID).mockReturnValueOnce('11111111-1111-4111-8111-111111111111');

    expect(new ExpoCryptoIdGenerator().generate()).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('asks for a new UUID on every call', () => {
    jest
      .mocked(Crypto.randomUUID)
      .mockReturnValueOnce('11111111-1111-4111-8111-111111111111')
      .mockReturnValueOnce('22222222-2222-4222-8222-222222222222');
    const generator = new ExpoCryptoIdGenerator();

    expect(generator.generate()).not.toBe(generator.generate());
  });
});
