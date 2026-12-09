import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';

import {
  AppText,
  Badge,
  Button,
  DateBadge,
  Glass,
  LogoMark,
  Prune,
  Screen,
} from '../components/ui';
import type { UserState } from '../reducers/user';
import { colors, radius, space } from '../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL?.trim().replace(/\/+$/, '');
const DAY = 24 * 60 * 60 * 1000;

type MyEvent = {
  _id: string;
  title: string;
  date?: string | null;
  format?: 'inPerson' | 'virtual';
  location?: { address?: string; city?: string } | null;
  organiser?: { firstname?: string; lastname?: string } | null;
};

const todayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const eventFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function eventTime(event: MyEvent) {
  return event.date ? Date.parse(event.date) : NaN;
}

function eventPlace(event: MyEvent) {
  return event.format === 'virtual'
    ? 'En ligne'
    : event.location?.address || event.location?.city || 'Lieu à préciser';
}

export default function HomeScreen() {
  const navigation = useNavigation();
  const { profile, token } = useSelector((state: { user: UserState }) => state.user.value);
  const [events, setEvents] = useState<MyEvent[]>([]);
  const [now, setNow] = useState(Date.now);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setNow(Date.now());
      const clock = setInterval(() => setNow(Date.now()), 1000);
      setLoading(true);
      setError('');
      setEvents([]);

      async function loadEvents() {
        try {
          if (!BACKEND_URL) throw new Error('Adresse du backend manquante.');
          if (!token) throw new Error('Connecte-toi pour voir tes événements.');

          const response = await fetch(`${BACKEND_URL}/events/me`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          });
          const data = await response.json().catch(() => null);
          if (!response.ok || !data?.result || !Array.isArray(data.events)) {
            throw new Error(
              data?.error ?? `Impossible de charger tes événements (HTTP ${response.status}).`,
            );
          }
          if (!controller.signal.aborted) setEvents(data.events);
        } catch (error) {
          if (!controller.signal.aborted) {
            setError(
              error instanceof Error ? error.message : 'Impossible de charger tes événements.',
            );
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      }

      void loadEvents();
      return () => {
        controller.abort();
        clearInterval(clock);
      };
    }, [token]),
  );

  // Le serveur renvoie les événements par date croissante. On prend le premier futur.
  const nextEvent = events.find((event) => eventTime(event) > now);
  const millisecondsLeft = nextEvent ? eventTime(nextEvent) - now : 0;
  const secondsLeft = Math.ceil(millisecondsLeft / 1000);
  const countdown = [
    { label: 'jours', value: Math.floor(secondsLeft / 86400) },
    { label: 'heures', value: Math.floor(secondsLeft / 3600) % 24 },
    { label: 'min', value: Math.floor(secondsLeft / 60) % 60 },
    { label: 'sec', value: secondsLeft % 60 },
  ];
  const otherEvents = events.filter((event) => event._id !== nextEvent?._id);
  const today = todayFormat.format(now);
  const firstname = profile?.firstname?.trim();

  function openEvent(eventId: string) {
    navigation.navigate('EventDetail', { eventId });
  }

  return (
    <Screen withTabBar gap={space.m}>
      <View style={styles.heading}>
        <View style={styles.greeting}>
          <AppText variant="small" style={styles.muted}>
            {today.charAt(0).toUpperCase() + today.slice(1)}
          </AppText>
          <AppText variant="titleXL">{firstname ? `Salut ${firstname}` : 'Salut !'}</AppText>
        </View>
        <LogoMark size={34} />
      </View>

      <Button
        label="Rechercher un event"
        variant="verre"
        icon="search"
        onPress={() => navigation.navigate('TabNavigator', { screen: 'ExploreTab' })}
      />
      <Button
        label="Créer nouvel event"
        icon="plus"
        onPress={() => navigation.navigate('TabNavigator', { screen: 'Create' })}
      />

      {loading && <AppText style={styles.muted}>Chargement de tes événements…</AppText>}
      {!!error && <AppText accessibilityRole="alert">{error}</AppText>}

      {nextEvent && (
        <Pressable accessibilityRole="button" onPress={() => openEvent(nextEvent._id)}>
          <Prune>
            <Image
              source={require('../assets/background.png')}
              style={styles.heroImage}
              resizeMode="cover"
              accessible={false}
            />
            <View style={styles.hero}>
              <View style={styles.sectionHeading}>
                <AppText variant="label" style={styles.onPruneSecondary}>
                  Prochain event
                </AppText>
                <Badge
                  label={
                    millisecondsLeft < DAY
                      ? 'Moins de 24 h'
                      : `J−${Math.ceil(millisecondsLeft / DAY)}`
                  }
                  variant="rose"
                />
              </View>
              <AppText variant="titleL" style={styles.onPrune}>
                {nextEvent.title}
              </AppText>
              <AppText variant="small" style={styles.onPruneSecondary}>
                {eventFormat.format(eventTime(nextEvent))} · {eventPlace(nextEvent)}
              </AppText>
              <View style={styles.countdown}>
                {countdown.map(({ label, value }) => (
                  <View key={label} style={styles.countdownCell}>
                    <AppText
                      variant="titleM"
                      style={styles.digits}
                      adjustsFontSizeToFit
                      numberOfLines={1}
                    >
                      {String(value).padStart(2, '0')}
                    </AppText>
                    <AppText variant="micro" style={styles.onPruneSecondary}>
                      {label}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          </Prune>
        </Pressable>
      )}

      <View style={styles.sectionHeading}>
        <AppText variant="label">Je participe</AppText>
        {otherEvents.length > 2 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showAll }}
            hitSlop={8}
            onPress={() => setShowAll((value) => !value)}
          >
            <AppText variant="small" style={styles.more}>
              {showAll ? 'Voir moins' : 'Tout voir'}
            </AppText>
          </Pressable>
        )}
      </View>

      {!loading && !error && otherEvents.length === 0 && (
        <AppText style={styles.muted}>
          {nextEvent
            ? 'Aucun autre événement pour le moment.'
            : 'Tu ne participes à aucun événement pour le moment.'}
        </AppText>
      )}

      {(showAll ? otherEvents : otherEvents.slice(0, 2)).map((event, index) => {
        const organiser = [event.organiser?.firstname, event.organiser?.lastname]
          .filter(Boolean)
          .join(' ');
        return (
          <Pressable
            key={event._id}
            accessibilityRole="button"
            onPress={() => openEvent(event._id)}
          >
            <Glass rounded={radius.l} style={styles.eventRow}>
              {event.date && Number.isFinite(eventTime(event)) && (
                <DateBadge date={event.date} variant={index % 2 === 0 ? 'rose' : 'prune'} />
              )}
              <View style={styles.eventText}>
                <AppText variant="cardTitle">{event.title}</AppText>
                <AppText variant="small" style={styles.muted}>
                  {eventPlace(event)}
                  {organiser ? ` · par ${organiser}` : ''}
                </AppText>
              </View>
            </Glass>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingVertical: space.s,
  },
  greeting: { flex: 1, gap: space.xs },
  muted: { color: colors.textSecondary },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  heroImage: { position: 'absolute', width: '100%', height: '100%', opacity: 0.26 },
  hero: { padding: space.l, gap: space.s },
  onPrune: { color: colors.onPrune },
  onPruneSecondary: { color: colors.onPruneSecondary },
  countdown: { flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  countdownCell: {
    flex: 1,
    minWidth: 0,
    borderRadius: radius.s,
    paddingVertical: space.s,
    alignItems: 'center',
    backgroundColor: colors.pruneCell,
  },
  digits: { color: colors.rose, paddingHorizontal: space.xs },
  more: { color: '#A81858' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m },
  eventText: { flex: 1, gap: space.xs },
});
