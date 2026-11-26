import {
  KeyValueStorage,
  SqliteThemePreferenceRepository,
} from '../SqliteThemePreferenceRepository';

// A small fake of the key-value store: it keeps values in a Map, like the real one keeps them in SQLite.
function fakeStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  values: Map<string, string>;
} {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

describe('SqliteThemePreferenceRepository', () => {
  it('follows the phone when nothing was saved yet', async () => {
    const repository = new SqliteThemePreferenceRepository(fakeStorage());

    expect(await repository.getPreference()).toBe('system');
  });

  it.each(['light', 'dark', 'system'] as const)('saves "%s" and reads it back', async (choice) => {
    const repository = new SqliteThemePreferenceRepository(fakeStorage());

    await repository.savePreference(choice);

    expect(await repository.getPreference()).toBe(choice);
  });

  it('keeps the latest choice when it is saved twice', async () => {
    const repository = new SqliteThemePreferenceRepository(fakeStorage());

    await repository.savePreference('dark');
    await repository.savePreference('light');

    expect(await repository.getPreference()).toBe('light');
  });

  it('stores the plain text under one fixed key', async () => {
    const storage = fakeStorage();

    await new SqliteThemePreferenceRepository(storage).savePreference('dark');

    expect(storage.values).toEqual(new Map([['themePreference', 'dark']]));
  });

  it('reads a value that was saved earlier under that key', async () => {
    const repository = new SqliteThemePreferenceRepository(
      fakeStorage({ themePreference: 'dark' }),
    );

    expect(await repository.getPreference()).toBe('dark');
  });

  it('does not trust a damaged saved value', async () => {
    const repository = new SqliteThemePreferenceRepository(
      fakeStorage({ themePreference: 'purple' }),
    );

    expect(await repository.getPreference()).toBe('system');
  });

  it('passes a storage failure on to the caller', async () => {
    const storage = fakeStorage();
    jest.mocked(storage.setItemAsync).mockRejectedValue(new Error('disk full'));

    await expect(
      new SqliteThemePreferenceRepository(storage).savePreference('dark'),
    ).rejects.toThrow('disk full');
  });
});
