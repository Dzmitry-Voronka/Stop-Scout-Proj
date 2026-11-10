import * as Crypto from 'expo-crypto';
import { IIdGenerator } from '../../domain/repositories/IIdGenerator';

// Random version 4 UUIDs, so two users never get the same id (unlike a timestamp).
export class ExpoCryptoIdGenerator implements IIdGenerator {
  generate(): string {
    return Crypto.randomUUID();
  }
}
