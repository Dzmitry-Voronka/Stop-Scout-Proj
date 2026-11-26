import { User } from '../../domain/entities/User';
import { DuplicateUsernameError } from '../../domain/errors/DuplicateUsernameError';
import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import { IIdGenerator } from '../../domain/repositories/IIdGenerator';
import { IPasswordHasher } from '../../domain/repositories/IPasswordHasher';
import { AuthError } from '.././AuthError';
import { RegisterUserUseCase } from '.././RegisterUserUseCase';

// Mocked ports: these tests prove the registration logic, not real SQLite or real bcrypt.
function authRepositoryWith(existing: User | null = null): IAuthRepository {
  return {
    findByUsername: jest.fn().mockResolvedValue(existing),
    createUser: jest.fn().mockResolvedValue(undefined),
  };
}

const fakeHasher: IPasswordHasher = {
  hash: jest.fn(async (plainText: string) => `hashed:${plainText}`),
  verify: jest.fn(),
};

const fixedIdGenerator: IIdGenerator = { generate: () => 'user-1' };

function useCaseWith(repository: IAuthRepository): RegisterUserUseCase {
  return new RegisterUserUseCase(repository, fakeHasher, fixedIdGenerator);
}

describe('RegisterUserUseCase', () => {
  it('creates a user with a generated id and the trimmed username', async () => {
    const repository = authRepositoryWith();

    const user = await useCaseWith(repository).execute('  dzmitry  ', 'secret');

    expect(user.id).toBe('user-1');
    expect(user.username).toBe('dzmitry');
    expect(repository.createUser).toHaveBeenCalledWith(user);
  });

  it('stores the hash and never the plain password', async () => {
    const repository = authRepositoryWith();

    const user = await useCaseWith(repository).execute('dzmitry', 'secret');

    expect(user.passwordHash).toBe('hashed:secret');
    expect(user.passwordHash).not.toBe('secret');
    expect(fakeHasher.hash).toHaveBeenCalledWith('secret');
  });

  describe('invalid input', () => {
    it.each([
      ['', 'secret'],
      ['   ', 'secret'],
      ['dzmitry', 'abc'],
      ['dzmitry', ''],
    ])('rejects username %p with password %p and saves nothing', async (username, password) => {
      const repository = authRepositoryWith();

      const result = useCaseWith(repository).execute(username, password);

      await expect(result).rejects.toBeInstanceOf(AuthError);
      expect(repository.createUser).not.toHaveBeenCalled();
    });

    it('accepts a password of exactly 4 characters', async () => {
      await expect(
        useCaseWith(authRepositoryWith()).execute('dzmitry', 'abcd'),
      ).resolves.toBeDefined();
    });
  });

  describe('duplicate username', () => {
    it('rejects an existing username and saves nothing', async () => {
      const existing = User.create({ id: 'old', username: 'dzmitry', passwordHash: 'h' });
      const repository = authRepositoryWith(existing);

      const result = useCaseWith(repository).execute('dzmitry', 'secret');

      await expect(result).rejects.toThrow('już istnieje');
      expect(repository.createUser).not.toHaveBeenCalled();
    });

    it('reports a username taken in the meantime (race) with the same message', async () => {
      const repository = authRepositoryWith();
      (repository.createUser as jest.Mock).mockRejectedValue(new DuplicateUsernameError());

      const result = useCaseWith(repository).execute('dzmitry', 'secret');

      await expect(result).rejects.toBeInstanceOf(AuthError);
      await expect(result).rejects.toThrow('już istnieje');
    });

    it('does not hide other storage errors', async () => {
      const repository = authRepositoryWith();
      (repository.createUser as jest.Mock).mockRejectedValue(new Error('disk full'));

      await expect(useCaseWith(repository).execute('dzmitry', 'secret')).rejects.toThrow(
        'disk full',
      );
    });

    it('looks the username up trimmed', async () => {
      const repository = authRepositoryWith();

      await useCaseWith(repository).execute('  dzmitry ', 'secret');

      expect(repository.findByUsername).toHaveBeenCalledWith('dzmitry');
    });
  });
});
