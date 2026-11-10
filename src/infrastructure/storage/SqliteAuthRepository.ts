import { User } from '../../domain/entities/User';
import { DuplicateUsernameError } from '../../domain/errors/DuplicateUsernameError';
import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import { SqlDatabase } from './SqlDatabase';
import { getDatabase } from './SqliteDatabase';

// SQLite names the column, so a clash on the id is not mistaken for a taken username.
const USERNAME_VIOLATION_TEXT = 'UNIQUE constraint failed: users.username';

// Reads the message instead of using instanceof, so it also works for errors from another JS realm.
function isUsernameTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    String(error.message).includes(USERNAME_VIOLATION_TEXT)
  );
}

interface UserRow {
  id: string;
  username: string;
  passwordHash: string;
}

export class SqliteAuthRepository implements IAuthRepository {
  // The database is a parameter so tests can use another engine. The app uses the real one.
  constructor(private readonly openDatabase: () => Promise<SqlDatabase> = getDatabase) {}

  async findByUsername(username: string): Promise<User | null> {
    const database = await this.openDatabase();
    // Parameterized query: the username is passed as a value, never glued into the SQL text.
    const row = await database.getFirstAsync<UserRow>(
      'SELECT id, username, passwordHash FROM users WHERE username = ?',
      [username],
    );
    return row === null ? null : User.create(row);
  }

  async createUser(user: User): Promise<void> {
    const database = await this.openDatabase();
    try {
      await database.runAsync('INSERT INTO users (id, username, passwordHash) VALUES (?, ?, ?)', [
        user.id,
        user.username,
        user.passwordHash,
      ]);
    } catch (error) {
      // The UNIQUE column is the real guard when two registrations race.
      if (isUsernameTaken(error)) {
        throw new DuplicateUsernameError();
      }
      throw error;
    }
  }
}
