import { Pressable, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useThemePreference } from '@/components/useThemePreference';
import { ThemePreference } from '@/src/domain/value-objects/ThemePreference';

const TITLE = 'Motyw';
const SAVE_ERROR_MESSAGE = 'Nie udało się zapisać wyboru motywu. Zadziała do zamknięcia aplikacji.';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Systemowy' },
  { value: 'light', label: 'Jasny' },
  { value: 'dark', label: 'Ciemny' },
];

// Three buttons: follow the phone, always light, always dark. The choice is saved.
export default function ThemeSelector() {
  const colors = Colors[useColorScheme()];
  const { preference, choose, saveFailed } = useThemePreference();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: colors.text }]}>{TITLE}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={TITLE}>
        {OPTIONS.map((option) => {
          const selected = option.value === preference;
          return (
            <Pressable
              key={option.value}
              style={[styles.option, { backgroundColor: selected ? colors.accent : colors.card }]}
              onPress={() => void choose(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionText, { color: selected ? '#fff' : colors.text }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {saveFailed ? (
        <Text style={[styles.error, { color: colors.delayMajor }]} accessibilityRole="alert">
          {SAVE_ERROR_MESSAGE}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    fontSize: 14,
    marginTop: 8,
  },
});
