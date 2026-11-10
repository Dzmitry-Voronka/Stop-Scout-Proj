import { User } from '../domain/entities/User';
import { IAuthRepository } from '../domain/repositories/IAuthRepository';
import { IPasswordHasher } from '../domain/repositories/IPasswordHasher';
import { AuthError } from './AuthError';

// One message for "no such user" and "wrong password", so it does not reveal which logins exist.
const INVALID_CREDENTIALS_MESSAGE = 'Nieprawidłowy login lub hasło.';

export class LoginUserUseCase {
  constructor(
    private readonly authRepository: IAuthRepository,
    private readonly passwordHasher: IPasswordHasher,
  ) {}

  async execute(username: string, password: string): Promise<User> {
    const user = await this.authRepository.findByUsername(username.trim());
    if (user === null || !(await this.passwordHasher.verify(password, user.passwordHash))) {
      throw new AuthError(INVALID_CREDENTIALS_MESSAGE);
    }
    return user;
  }
}
