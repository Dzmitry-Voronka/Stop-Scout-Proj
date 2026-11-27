import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import Colors from '@/constants/Colors';
import HeaderBackButton from '@/components/HeaderBackButton';
import { useColorScheme } from '@/components/useColorScheme';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    // "history": Back returns to the screen the user came from (the list, the map or the account).
    <Tabs
      backBehavior="history"
      screenOptions={{ tabBarActiveTintColor: Colors[colorScheme].tint }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Przystanki',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'bus', android: 'directions_bus', web: 'directions_bus' }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Mapa',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'map', android: 'map', web: 'map' }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
      {/* The departures screen is a tab screen with no button in the bar: it opens from a stop, and
          the bar stays visible. Only its button is hidden. "href: null" must not be used here: in
          this Expo Router version it marks the tab as hidden, and a hidden tab can not be opened
          (the navigator sends the user back to the first visible tab). */}
      <Tabs.Screen
        name="stop/[stopIds]"
        options={{
          title: 'Odjazdy',
          tabBarItemStyle: styles.hiddenTabButton,
          headerLeft: () => <HeaderBackButton />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Konto',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'person', android: 'person', web: 'person' }}
              tintColor={color}
              size={28}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  // "none" removes the button and its space, so the three real tabs share the whole bar.
  hiddenTabButton: {
    display: 'none',
  },
});
