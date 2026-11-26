import { User, UserProps } from '.././User';

function validProps(overrides: Partial<UserProps> = {}): UserProps {
  return { id: 'u-1', username: 'dzmitry', passwordHash: 'hashed-value', ...overrides };
}

describe('User', () => {
  it('keeps the given values', () => {
    const user = User.create(validProps());

    expect(user.id).toBe('u-1');
    expect(user.username).toBe('dzmitry');
    expect(user.passwordHash).toBe('hashed-value');
  });

  it('trims the username', () => {
    expect(User.create(validProps({ username: '  dzmitry  ' })).username).toBe('dzmitry');
  });

  it.each(['', '   '])('rejects an empty id %p', (id) => {
    expect(() => User.create(validProps({ id }))).toThrow('id');
  });

  it.each(['', '   '])('rejects an empty username %p', (username) => {
    expect(() => User.create(validProps({ username }))).toThrow('Username');
  });

  it('rejects an empty password hash', () => {
    expect(() => User.create(validProps({ passwordHash: '' }))).toThrow('hash');
  });

  it('is the same user when the id matches, even if the username differs', () => {
    const a = User.create(validProps({ username: 'first' }));
    const b = User.create(validProps({ username: 'second' }));

    expect(a.equals(b)).toBe(true);
  });

  it('is a different user when the id differs', () => {
    expect(User.create(validProps({ id: 'a' })).equals(User.create(validProps({ id: 'b' })))).toBe(
      false,
    );
  });
});
