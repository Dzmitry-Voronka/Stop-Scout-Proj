import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';

const BACK_LABEL = 'Wróć';

// The departures screen lives inside the tabs, which have no back button of their own.
// Back returns to the screen the user came from (the tabs remember their history).
export default function HeaderBackButton() {
  const router = useRouter();
  const colors = Colors[useColorScheme()];

  const goBack = () => {
    // A stop opened without any earlier screen (for example from a link) has nothing to go back to.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <Pressable
      style={styles.button}
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel={BACK_LABEL}
    >
      <Text style={[styles.text, { color: colors.tint }]}>{`‹ ${BACK_LABEL}`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  text: {
    fontSize: 17,
  },
});
