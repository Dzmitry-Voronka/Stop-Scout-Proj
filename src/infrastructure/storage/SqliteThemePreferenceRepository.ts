import Storage from 'expo-sqlite/kv-store';

import { IThemePreferenceRepository } from '../../domain/repositories/IThemePreferenceRepository';
import { parseThemePreference, ThemePreference } from '../../domain/value-objects/ThemePreference';

// The part of the key-value store that is used, so tests can pass a fake one.
export interface KeyValueStorage {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
}

const THEME_PREFERENCE_KEY = 'themePreference';

// expo-sqlite has a small key-value store built in: one value is enough for this setting,
// so it needs no table and no migration.
export class SqliteThemePreferenceRepository implements IThemePreferenceRepository {
  constructor(private readonly storage: KeyValueStorage = Storage) {}

  async getPreference(): Promise<ThemePreference> {
    return parseThemePreference(await this.storage.getItemAsync(THEME_PREFERENCE_KEY));
  }

  async savePreference(preference: ThemePreference): Promise<void> {
    await this.storage.setItemAsync(THEME_PREFERENCE_KEY, preference);
  }
}
