import { ThemePreference } from '../value-objects/ThemePreference';

// Port for the saved light/dark choice. One choice for the whole app, not one per user.
export interface IThemePreferenceRepository {
  // Never returns an invalid value: nothing saved yet or a damaged value gives the default.
  getPreference(): Promise<ThemePreference>;
  savePreference(preference: ThemePreference): Promise<void>;
}
