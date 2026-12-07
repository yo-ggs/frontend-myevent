import { Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, Prune } from '../components/ui';
import { IconName } from '../components/ui/Icon';
import { colors, radius } from '../styles/theme';

const ICONS: Record<string, IconName> = { Home: 'home', ExploreTab: 'compass', Create: 'create', Notifications: 'bell', Profile: 'user' };

// Barre du bas flottante en dégradé prune (composant « Barre de navigation » du UI kit).
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <Prune rounded={radius.xl} style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const color = focused ? colors.rose : colors.onPruneSecondary;
          const label = (descriptors[route.key].options.title ?? route.name) as string;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              onPress={() => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
              }}
              style={styles.item}
            >
              <Icon name={ICONS[route.name] ?? 'home'} size={22} color={color} />
              <AppText variant="micro" style={{ color }}>{label}</AppText>
            </Pressable>
          );
        })}
      </Prune>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 8 },
  item: { alignItems: 'center', gap: 3, minWidth: 56, paddingVertical: 6 },
});
