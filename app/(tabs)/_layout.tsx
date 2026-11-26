import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';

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
      {/* A tab screen that has no button in the bar: it opens from a stop, and the bar stays visible. */}
      <Tabs.Screen
        name="stop/[stopId]"
        options={{ href: null, title: 'Odjazdy', headerLeft: () => <HeaderBackButton /> }}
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
