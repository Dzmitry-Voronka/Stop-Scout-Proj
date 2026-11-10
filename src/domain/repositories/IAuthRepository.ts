import { User } from '../entities/User';

// Port: where users are stored is decided by the adapter (SQLite), not by the domain.
export interface IAuthRepository {
  findByUsername(username: string): Promise<User | null>;
  // Rejects with DuplicateUsernameError when the username is already taken.
  createUser(user: User): Promise<void>;
}
