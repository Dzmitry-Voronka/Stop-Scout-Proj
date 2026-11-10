const EMPTY_ID_ERROR = 'User id must not be empty';
const EMPTY_USERNAME_ERROR = 'Username must not be empty';
const EMPTY_PASSWORD_HASH_ERROR = 'Password hash must not be empty';

export interface UserProps {
  id: string;
  username: string;
  passwordHash: string;
}

// Entity: identified by id. It holds only the password hash, never the plain password.
export class User {
  private constructor(
    public readonly id: string,
    public readonly username: string,
    public readonly passwordHash: string,
  ) {}

  static create(props: UserProps): User {
    if (props.id.trim() === '') {
      throw new Error(EMPTY_ID_ERROR);
    }
    const username = props.username.trim();
    if (username === '') {
      throw new Error(EMPTY_USERNAME_ERROR);
    }
    if (props.passwordHash === '') {
      throw new Error(EMPTY_PASSWORD_HASH_ERROR);
    }
    return new User(props.id, username, props.passwordHash);
  }

  equals(other: User): boolean {
    return this.id === other.id;
  }
}
