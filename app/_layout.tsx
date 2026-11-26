import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useColorScheme } from '@/components/useColorScheme';
import { useRestoreThemePreference } from '@/components/useThemePreference';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  // The saved light/dark choice is applied once at start. It is here, not on the account screen,
  // because tabs open only when visited, and the whole app must follow the choice from the start.
  useRestoreThemePreference();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* The departures screen is inside the tabs, so the tab bar never disappears. */}
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      {/* "auto": light clock on a dark screen and the other way round, so it is always readable. */}
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
