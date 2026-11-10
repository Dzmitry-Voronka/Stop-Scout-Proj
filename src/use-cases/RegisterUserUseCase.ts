import { User } from '../domain/entities/User';
import { IAuthRepository } from '../domain/repositories/IAuthRepository';
import { IIdGenerator } from '../domain/repositories/IIdGenerator';
import { IPasswordHasher } from '../domain/repositories/IPasswordHasher';
import { AuthError } from './AuthError';

const MIN_PASSWORD_LENGTH = 4;
const INVALID_INPUT_MESSAGE = `Login nie może być pusty. Minimalna długość hasła: ${MIN_PASSWORD_LENGTH}.`;
const USERNAME_TAKEN_MESSAGE = 'Użytkownik o podanym loginie już istnieje.';

// Depends on ports only: storage, hashing and id generation are decided by the adapters.
export class RegisterUserUseCase {
  constructor(
    private readonly authRepository: IAuthRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly idGenerator: IIdGenerator,
  ) {}

  async execute(username: string, password: string): Promise<User> {
    const trimmedUsername = username.trim();
    if (trimmedUsername === '' || password.length < MIN_PASSWORD_LENGTH) {
      throw new AuthError(INVALID_INPUT_MESSAGE);
    }

    if ((await this.authRepository.findByUsername(trimmedUsername)) !== null) {
      throw new AuthError(USERNAME_TAKEN_MESSAGE);
    }

    // Only the hash is stored; the plain password is not kept anywhere.
    const user = User.create({
      id: this.idGenerator.generate(),
      username: trimmedUsername,
      passwordHash: await this.passwordHasher.hash(password),
    });
    await this.authRepository.createUser(user);
    return user;
  }
}
