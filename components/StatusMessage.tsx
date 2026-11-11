import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

const DEFAULT_RETRY_LABEL = 'Spróbuj ponownie';

export interface StatusMessageProps {
  message: string;
  loading?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
}

// One place for the loading, empty and error texts, so every screen shows them the same way.
export default function StatusMessage({
  message,
  loading = false,
  onRetry,
  retryLabel = DEFAULT_RETRY_LABEL,
}: StatusMessageProps) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      {loading ? <ActivityIndicator size="large" color={colors.tint} /> : null}
      <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      {onRetry !== undefined ? (
        <Pressable
          style={[styles.retry, { backgroundColor: colors.accent }]}
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
        >
          <Text style={styles.retryText}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  retry: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 8,
    justifyContent: 'center',
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
