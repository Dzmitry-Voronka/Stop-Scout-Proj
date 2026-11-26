import { Appearance } from 'react-native';

import { IThemePreferenceRepository } from '../../../domain/repositories/IThemePreferenceRepository';
import { ThemePreference } from '../../../domain/value-objects/ThemePreference';
import {
  applyThemePreference,
  chooseThemePreference,
  readThemePreference,
  restoreThemePreference,
} from '../themePreference';

// Mocked port: these tests prove what the app does with the choice, not the real storage.
function repositoryWith(
  overrides: Partial<Record<keyof IThemePreferenceRepository, jest.Mock>> = {},
): IThemePreferenceRepository {
  return {
    getPreference: jest.fn().mockResolvedValue('system'),
    savePreference: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('applyThemePreference', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ['system', 'auto'],
    ['light', 'light'],
    ['dark', 'dark'],
  ] as const)('turns "%s" into the Appearance value "%s"', (choice, expected) => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});

    applyThemePreference(choice);

    expect(setColorScheme).toHaveBeenCalledTimes(1);
    expect(setColorScheme).toHaveBeenCalledWith(expected);
  });
});

describe('readThemePreference', () => {
  it('returns the saved choice', async () => {
    const repository = repositoryWith({ getPreference: jest.fn().mockResolvedValue('light') });

    expect(await readThemePreference(repository)).toBe('light');
  });

  it('returns null instead of throwing when the choice can not be read', async () => {
    const repository = repositoryWith({
      getPreference: jest.fn().mockRejectedValue(new Error('database locked')),
    });

    expect(await readThemePreference(repository)).toBeNull();
  });

  it('does not change how the app looks', async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});

    await readThemePreference(
      repositoryWith({ getPreference: jest.fn().mockResolvedValue('dark') }),
    );

    expect(setColorScheme).not.toHaveBeenCalled();
    setColorScheme.mockRestore();
  });
});

describe('restoreThemePreference', () => {
  it('applies the saved choice and returns it', async () => {
    const apply = jest.fn();
    const repository = repositoryWith({ getPreference: jest.fn().mockResolvedValue('dark') });

    const restored = await restoreThemePreference(repository, apply);

    expect(restored).toBe('dark');
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith('dark');
  });

  it('applies the default when nothing was saved', async () => {
    const apply = jest.fn();

    await restoreThemePreference(repositoryWith(), apply);

    expect(apply).toHaveBeenCalledWith('system');
  });

  it('changes nothing and does not throw when the saved choice can not be read', async () => {
    const apply = jest.fn();
    const repository = repositoryWith({
      getPreference: jest.fn().mockRejectedValue(new Error('database locked')),
    });

    const restored = await restoreThemePreference(repository, apply);

    expect(restored).toBeNull();
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('chooseThemePreference', () => {
  it('applies the choice and saves it', async () => {
    const apply = jest.fn();
    const repository = repositoryWith();

    const saved = await chooseThemePreference(repository, 'light', apply);

    expect(saved).toBe(true);
    expect(apply).toHaveBeenCalledWith('light');
    expect(repository.savePreference).toHaveBeenCalledWith('light');
  });

  it('applies the choice before the save is finished', async () => {
    const order: string[] = [];
    const apply = jest.fn(() => order.push('apply'));
    const repository = repositoryWith({
      savePreference: jest.fn(async () => {
        order.push('save');
      }),
    });

    await chooseThemePreference(repository, 'dark', apply);

    expect(order).toEqual(['apply', 'save']);
  });

  it('still applies the choice when saving fails, and says it was not saved', async () => {
    const apply = jest.fn();
    const repository = repositoryWith({
      savePreference: jest.fn().mockRejectedValue(new Error('disk full')),
    });

    const saved = await chooseThemePreference(repository, 'dark' as ThemePreference, apply);

    expect(saved).toBe(false);
    expect(apply).toHaveBeenCalledWith('dark');
  });
});
