import { Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, Prune } from './ui';
import { IconName } from './ui/Icon';
import { TabParams } from '../types/navigation';
import { colors, radius } from '../styles/theme';
import { useUnreadNotificationCount } from '../utils/NotificationsProvider';
import { CoachTarget } from './CoachMarks';

const ICONS: Record<string, IconName> = {
  Home: 'home',
  ExploreTab: 'compass',
  Create: 'create',
  Notifications: 'bell',
  Profile: 'user',
};

// Les 5 onglets, dans l'ordre (mêmes titres que TabNavigator dans App.tsx)
const TABS: { name: keyof TabParams; title: string }[] = [
  { name: 'Home', title: 'Accueil' },
  { name: 'ExploreTab', title: 'Explorer' },
  { name: 'Create', title: 'Créer' },
  { name: 'Notifications', title: 'Notifs' },
  { name: 'Profile', title: 'Profil' },
];

type Item = { key: string; name: string; label: string; focused: boolean; onPress: () => void };

// Dessin de la barre du bas flottante en dégradé prune (composant « Barre de navigation » du UI kit)
function TabBarView({ items }: { items: Item[] }) {
  const insets = useSafeAreaInsets();
  const unreadCount = useUnreadNotificationCount();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <Prune rounded={radius.xl} style={styles.bar}>
        {items.map((item) => {
          const color = item.focused ? colors.rose : colors.onPruneSecondary;
          const showBadge = item.name === 'Notifications' && unreadCount > 0;
          return (
            // CoachTarget : une bulle d'aide peut montrer l'onglet (ex. 'tab.Notifications')
            <CoachTarget key={item.key} id={'tab.' + item.name}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: item.focused }}
                accessibilityLabel={
                  showBadge ? `${item.label}, notifications non lues : ${unreadCount}` : item.label
                }
                onPress={item.onPress}
                style={styles.item}
              >
                <View>
                  <Icon name={ICONS[item.name] ?? 'home'} size={22} color={color} />
                  {showBadge && (
                    <View style={styles.badge}>
                      <AppText variant="micro" style={styles.badgeText}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </AppText>
                    </View>
                  )}
                </View>
                <AppText variant="micro" style={{ color }}>
                  {item.label}
                </AppText>
              </Pressable>
            </CoachTarget>
          );
        })}
      </Prune>
    </View>
  );
}

// Barre utilisée par les onglets (TabNavigator dans App.tsx)
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const items = state.routes.map((route, index) => {
    const focused = state.index === index;
    return {
      key: route.key,
      name: route.name,
      label: (descriptors[route.key].options.title ?? route.name) as string,
      focused,
      onPress: () => {
        const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
      },
    };
  });
  return <TabBarView items={items} />;
}

// Même barre, pour un écran ouvert PAR-DESSUS les onglets (ex. Mon event, 04b) :
// un appui ramène à l'onglet choisi. focused : l'onglet à mettre en rose (ex. « Créer » sur le
// formulaire de création), sinon aucun, puisqu'on n'est dans aucun d'eux.
// À passer dans le footer de <Screen withTabBar footer={<StaticTabBar />}>.
export function StaticTabBar({ focused }: { focused?: keyof TabParams }) {
  const navigation = useNavigation();
  const items = TABS.map((tab) => ({
    key: tab.name,
    name: tab.name,
    label: tab.title,
    focused: tab.name === focused,
    onPress: () => {
      if (tab.name === focused) return; // on y est déjà
      // « Créer » ouvre le formulaire par-dessus les onglets (voir TabNavigator dans App.tsx)
      if (tab.name === 'Create') return navigation.navigate('CreateEvent');
      navigation.navigate('TabNavigator', { screen: tab.name });
    },
  }));
  return <TabBarView items={items} />;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  bar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  badge: {
    position: 'absolute',
    top: -5,
    left: 15,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rose,
    borderRadius: radius.pill,
  },
  badgeText: { color: colors.onRose },
  item: { alignItems: 'center', gap: 3, minWidth: 56, paddingVertical: 6 },
});
