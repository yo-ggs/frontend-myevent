import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { AppText, Glass, Icon } from './ui';
import { useNotifications } from '../utils/NotificationsProvider';
import { icons, notificationTitle } from '../screens/NotificationsScreen';
import { colors, radius, space } from '../styles/theme';
import type { RootStackParams } from '../types/navigation';

const VISIBLE_MS = 5000; // le bandeau reste 5 s, puis remonte tout seul

// Bandeau en haut de l'écran quand une notif arrive pendant qu'on utilise l'app.
// Un appui ouvre l'onglet Notifs. Pas de bandeau si on est déjà sur cet onglet.
export default function NotificationBanner({
  navigation,
}: {
  navigation: NavigationContainerRefWithCurrent<RootStackParams>;
}) {
  const { fresh, dismissFresh } = useNotifications();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current; // 0 : caché au-dessus de l'écran, 1 : visible

  const onNotifications =
    navigation.isReady() && navigation.getCurrentRoute()?.name === 'Notifications';

  useEffect(() => {
    if (!fresh) return;
    if (onNotifications) return dismissFresh(); // la liste l'affiche déjà
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, useNativeDriver: true }).start();
    const timer = setTimeout(hide, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [fresh]);

  const hide = () =>
    Animated.timing(slide, { toValue: 0, duration: 200, useNativeDriver: true }).start(
      ({ finished }) => finished && dismissFresh(),
    );

  if (!fresh || onNotifications) return null;

  const open = () => {
    dismissFresh();
    navigation.navigate('TabNavigator', { screen: 'Notifications' });
  };

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          top: insets.top + space.s,
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] }) },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nouvelle notif : ${notificationTitle(fresh)}`}
        accessibilityHint="Ouvre tes notifs"
        onPress={open}
      >
        {/* Fond opaque sous le verre (qui est transparent) : l'écran derrière ne se voit pas à travers */}
        <View style={styles.shadow}>
          <Glass style={styles.card}>
            <View style={styles.icon}>
              <Icon name={icons[fresh.type]} size={18} color={colors.onRose} />
            </View>
            <AppText variant="small" numberOfLines={2} style={{ flex: 1 }}>
              {notificationTitle(fresh)}
            </AppText>
          </Glass>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space.m, right: space.m },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.s, padding: 12 },
  shadow: {
    borderRadius: radius.l,
    backgroundColor: colors.page,
    // une ombre pour qu'il se détache de l'écran en dessous
    shadowColor: colors.text,
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rose,
  },
});
