import {
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  THEME_PREFERENCES,
} from '../ThemePreference';

describe('ThemePreference', () => {
  it('offers the three choices: follow the phone, light and dark', () => {
    expect([...THEME_PREFERENCES]).toEqual(['system', 'light', 'dark']);
  });

  it('follows the phone by default', () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe('system');
  });

  describe('parseThemePreference', () => {
    it.each(['system', 'light', 'dark'])('keeps the valid choice "%s"', (value) => {
      expect(parseThemePreference(value)).toBe(value);
    });

    it.each([null, undefined, '', 'DARK', 'Light', ' dark', 'auto', 'blue', 1, true, {}, []])(
      'falls back to the default for the damaged value %p',
      (value) => {
        expect(parseThemePreference(value)).toBe('system');
      },
    );
  });
});
