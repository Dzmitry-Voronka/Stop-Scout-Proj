import { BcryptPasswordHasher } from '.././BcryptPasswordHasher';

// These tests run the real bcryptjs library (not a mock), so each hash takes real time.
describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher();

  it('creates a bcrypt hash with cost 10', async () => {
    expect(await hasher.hash('secret')).toMatch(/^\$2[aby]\$10\$/);
  });

  it('does not contain the plain password', async () => {
    expect(await hasher.hash('secret')).not.toContain('secret');
  });

  it('gives a different hash each time for the same password (random salt)', async () => {
    const first = await hasher.hash('secret');
    const second = await hasher.hash('secret');

    expect(first).not.toBe(second);
  });

  it('accepts the right password', async () => {
    const hash = await hasher.hash('secret');

    expect(await hasher.verify('secret', hash)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hasher.hash('secret');

    expect(await hasher.verify('Secret', hash)).toBe(false);
  });

  it('rejects an empty password', async () => {
    const hash = await hasher.hash('secret');

    expect(await hasher.verify('', hash)).toBe(false);
  });

  it('handles Polish letters', async () => {
    const hash = await hasher.hash('zażółć gęślą jaźń');

    expect(await hasher.verify('zażółć gęślą jaźń', hash)).toBe(true);
    expect(await hasher.verify('zazolc gesla jazn', hash)).toBe(false);
  });

  it.each(['', 'not-a-hash'])('rejects a stored hash that is not valid: %p', async (badHash) => {
    expect(await hasher.verify('secret', badHash)).toBe(false);
  });

  // A known limit of bcrypt, written down here so nobody is surprised by it.
  it('only looks at the first 72 bytes of a password', async () => {
    const hash = await hasher.hash('a'.repeat(72));

    expect(await hasher.verify('a'.repeat(100), hash)).toBe(true);
  });
});
