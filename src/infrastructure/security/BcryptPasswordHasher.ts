import bcrypt from 'bcryptjs';
import * as Crypto from 'expo-crypto';
import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';

// Cost 10 means 2^10 rounds, the usual default: slow on purpose, to make password guessing hard.
const SALT_ROUNDS = 10;

type RandomBytes = (length: number) => number[];

const expoRandomBytes: RandomBytes = (length) => Array.from(Crypto.getRandomBytes(length));

export class BcryptPasswordHasher implements IPasswordHasher {
  constructor(randomBytes: RandomBytes = expoRandomBytes) {
    // Hermes has no crypto module, so bcryptjs would fail while creating the salt.
    // This gives it a secure source of random bytes instead.
    bcrypt.setRandomFallback(randomBytes);
  }

  // The async functions work in chunks of up to 100 ms and yield between them, so the screen is
  // not blocked for the whole hash.
  async hash(plainText: string): Promise<string> {
    return bcrypt.hash(plainText, SALT_ROUNDS);
  }

  async verify(plainText: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainText, hash);
  }
}
