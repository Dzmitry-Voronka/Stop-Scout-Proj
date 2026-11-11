import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { describeStop } from '@/components/describeStop';
import { Stop } from '@/src/domain/entities/Stop';

// Fixed height, so the list can jump to any position without measuring every row.
export const STOP_ROW_HEIGHT = 64;

export interface StopListItemProps {
  stop: Stop;
  isFavorite: boolean;
  // The star is shown only when someone is logged in; without it the control would do nothing.
  canFavorite: boolean;
  onPress: (stop: Stop) => void;
  onToggleFavorite: (stop: Stop) => void;
}

function StopListItem({
  stop,
  isFavorite,
  canFavorite,
  onPress,
  onToggleFavorite,
}: StopListItemProps) {
  const colors = Colors[useColorScheme()];
  const description = describeStop(stop);
  const favoriteLabel = isFavorite
    ? `Usuń przystanek ${stop.stopName} z ulubionych`
    : `Dodaj przystanek ${stop.stopName} do ulubionych`;

  return (
    <View style={[styles.row, { backgroundColor: colors.card }]}>
      <Pressable
        style={styles.main}
        onPress={() => onPress(stop)}
        accessibilityRole="button"
        accessibilityLabel={`Odjazdy z przystanku ${stop.stopName}, ${description}`}
      >
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {stop.stopName}
        </Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={1}>
          {description}
        </Text>
      </Pressable>
      {canFavorite ? (
        <Pressable
          style={styles.star}
          onPress={() => onToggleFavorite(stop)}
          accessibilityRole="button"
          accessibilityLabel={favoriteLabel}
          accessibilityState={{ selected: isFavorite }}
        >
          <SymbolView
            name={{
              ios: isFavorite ? 'star.fill' : 'star',
              android: isFavorite ? 'star' : 'star_border',
              web: isFavorite ? 'star' : 'star_border',
            }}
            tintColor={isFavorite ? colors.delayMinor : colors.textSecondary}
            size={26}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

// Typing in the search box re-renders the list; memo keeps rows whose props did not change.
export default memo(StopListItem);

const styles = StyleSheet.create({
  row: {
    // Row on purpose: React Native lays children out in a column by default.
    flexDirection: 'row',
    alignItems: 'center',
    height: STOP_ROW_HEIGHT - 8,
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
  },
  main: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 12,
    minHeight: 44,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
  },
  desc: {
    fontSize: 13,
    marginTop: 2,
  },
  star: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
