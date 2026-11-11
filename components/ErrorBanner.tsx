import { Pressable, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

const DISMISS_LABEL = 'Zamknij';

export interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

// A short message above a list, for example when a favorite could not be saved.
export default function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  const colors = Colors[useColorScheme()];

  return (
    <View
      style={[styles.banner, { backgroundColor: colors.card, borderColor: colors.delayMajor }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      <Pressable
        style={styles.dismiss}
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel={DISMISS_LABEL}
      >
        <Text style={[styles.dismissText, { color: colors.delayMajor }]}>{DISMISS_LABEL}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingLeft: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  message: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  dismiss: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  dismissText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
