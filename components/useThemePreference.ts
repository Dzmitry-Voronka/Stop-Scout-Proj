import { useCallback, useEffect, useState } from 'react';

import { container } from '@/src/di/container';
import {
  DEFAULT_THEME_PREFERENCE,
  ThemePreference,
} from '@/src/domain/value-objects/ThemePreference';
import {
  chooseThemePreference,
  readThemePreference,
  restoreThemePreference,
} from '@/src/presentation/theme/themePreference';

// At app start: the saved light/dark choice is applied once.
export function useRestoreThemePreference(): void {
  useEffect(() => {
    void restoreThemePreference(container.themePreferenceRepository);
  }, []);
}

// For the selector: which choice is active, how to change it, and whether the last save failed.
export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    // If the screen closes before the answer arrives, the late answer is ignored.
    let cancelled = false;
    // Only reads the saved choice for the buttons; applying it is done once at app start.
    void readThemePreference(container.themePreferenceRepository).then((saved) => {
      if (!cancelled && saved !== null) setPreference(saved);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = useCallback(async (next: ThemePreference) => {
    setPreference(next);
    setSaveFailed(false);
    const saved = await chooseThemePreference(container.themePreferenceRepository, next);
    setSaveFailed(!saved);
  }, []);

  return { preference, choose, saveFailed };
}
