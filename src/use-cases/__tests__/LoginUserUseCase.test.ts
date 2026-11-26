import { User } from '../../domain/entities/User';
import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';
import { AuthError } from '.././AuthError';
import { LoginUserUseCase } from '.././LoginUserUseCase';

const STORED_USER = User.create({
  id: 'user-1',
  username: 'dzmitry',
  passwordHash: 'hashed:secret',
});

// Mocked ports: these tests prove the login logic, not real SQLite or real bcrypt.
function authRepositoryWith(user: User | null): IAuthRepository {
  return {
    findByUsername: jest.fn().mockResolvedValue(user),
    createUser: jest.fn(),
  };
}

function hasherAccepting(): IPasswordHasher {
  return {
    hash: jest.fn(),
    verify: jest.fn(async (plainText: string, hash: string) => hash === `hashed:${plainText}`),
  };
}

describe('LoginUserUseCase', () => {
  it('returns the user for the right password', async () => {
    const useCase = new LoginUserUseCase(authRepositoryWith(STORED_USER), hasherAccepting());

    const user = await useCase.execute('dzmitry', 'secret');

    expect(user.equals(STORED_USER)).toBe(true);
  });

  it('checks the password against the stored hash', async () => {
    const hasher = hasherAccepting();

    await new LoginUserUseCase(authRepositoryWith(STORED_USER), hasher).execute(
      'dzmitry',
      'secret',
    );

    expect(hasher.verify).toHaveBeenCalledWith('secret', 'hashed:secret');
  });

  it('rejects a wrong password with the common message', async () => {
    const useCase = new LoginUserUseCase(authRepositoryWith(STORED_USER), hasherAccepting());

    const result = useCase.execute('dzmitry', 'wrong');

    await expect(result).rejects.toBeInstanceOf(AuthError);
    await expect(result).rejects.toThrow('Nieprawidłowy login lub hasło.');
  });

  it('rejects an unknown user with the same message, without checking any hash', async () => {
    const hasher = hasherAccepting();
    const useCase = new LoginUserUseCase(authRepositoryWith(null), hasher);

    const result = useCase.execute('nobody', 'secret');

    await expect(result).rejects.toThrow('Nieprawidłowy login lub hasło.');
    expect(hasher.verify).not.toHaveBeenCalled();
  });

  it('looks the username up trimmed', async () => {
    const repository = authRepositoryWith(STORED_USER);

    await new LoginUserUseCase(repository, hasherAccepting()).execute('  dzmitry ', 'secret');

    expect(repository.findByUsername).toHaveBeenCalledWith('dzmitry');
  });
});
