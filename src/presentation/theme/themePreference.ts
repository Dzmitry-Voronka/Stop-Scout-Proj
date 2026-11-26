import { Appearance } from 'react-native';

import { IThemePreferenceRepository } from '../../domain/repositories/IThemePreferenceRepository';
import { ThemePreference } from '../../domain/value-objects/ThemePreference';

// What the React Native Appearance API calls each choice. "auto" gives the decision back to the phone.
const APPEARANCE_OVERRIDES: Record<ThemePreference, 'light' | 'dark' | 'auto'> = {
  system: 'auto',
  light: 'light',
  dark: 'dark',
};

// Every screen reads the colour mode through one hook, so one call here changes the whole app.
export function applyThemePreference(preference: ThemePreference): void {
  Appearance.setColorScheme(APPEARANCE_OVERRIDES[preference]);
}

type ApplyTheme = (preference: ThemePreference) => void;

// Reads the saved choice. null when it can not be read: the caller then keeps what it has.
export async function readThemePreference(
  repository: IThemePreferenceRepository,
): Promise<ThemePreference | null> {
  try {
    return await repository.getPreference();
  } catch {
    return null;
  }
}

// At start: apply the saved choice. If it can not be read, the app simply follows the phone.
export async function restoreThemePreference(
  repository: IThemePreferenceRepository,
  apply: ApplyTheme = applyThemePreference,
): Promise<ThemePreference | null> {
  const preference = await readThemePreference(repository);
  if (preference !== null) {
    apply(preference);
  }
  return preference;
}

// The new look is applied at once, before the save, so the screen never waits for the database.
// Returns false when the choice could not be saved (it still works until the app is closed).
export async function chooseThemePreference(
  repository: IThemePreferenceRepository,
  preference: ThemePreference,
  apply: ApplyTheme = applyThemePreference,
): Promise<boolean> {
  apply(preference);
  try {
    await repository.savePreference(preference);
    return true;
  } catch {
    return false;
  }
}
