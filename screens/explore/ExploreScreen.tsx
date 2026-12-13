import { useEffect, useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { useSelector } from 'react-redux';

import { AppText, Button, DateBadge, Glass, Screen, SearchBar } from '../../components/ui';
import type { UserState } from '../../reducers/user';
import { space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';

type ExploreEvent = {
  _id: string;
  title: string;
  type: string;
  date?: string | null;
  format?: 'inPerson' | 'virtual';
  location?: { city?: string } | null;
  place?: string | null;
};

export default function ExploreScreen() {
  const navigation = useNavigation();
  const isTab = useRoute().name === 'ExploreTab';
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [query, setQuery] = useState('');
  const [events, setEvents] = useState<ExploreEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isTab) return;
    return navigation.addListener('blur', () => {
      const state = navigation.getState();
      if (state && state.routes[state.index]?.name !== 'ExploreTab') setQuery('');
    });
  }, [isTab, navigation]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = setTimeout(async () => {
      try {
        const path = '/events/explore?q=' + encodeURIComponent(query.trim());
        const data = await apiRequest<{ events: ExploreEvent[] }>(path, { token });

        if (!cancelled) setEvents(data.events);
      } catch (error) {
        if (!cancelled) {
          setError(error instanceof Error ? error.message : 'Recherche indisponible.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, token]);

  return (
    <Screen withTabBar={isTab}>
      <AppText variant='titleXL'>Explorer</AppText>

      <Glass>
        <SearchBar
          placeholder='Rechercher un événement'
          accessibilityLabel='Rechercher un événement'
          value={query}
          onChangeText={setQuery}
          maxLength={100}
        />
      </Glass>

      {loading ? (
        <AppText>Recherche en cours…</AppText>
      ) : error ? (
        <AppText accessibilityRole='alert'>{error}</AppText>
      ) : (
        <>
          <AppText variant='small'>
            {events.length === 0
              ? 'Aucun événement trouvé.'
              : events.length + (events.length === 1 ? ' événement' : ' événements')}
          </AppText>

          {events.map((event) => (
            <Glass key={event._id} style={styles.card}>
              {event.date && <DateBadge date={event.date} variant='prune' />}

              <View style={styles.details}>
                <AppText variant='cardTitle' numberOfLines={2}>
                  {event.title}
                </AppText>
                <AppText variant='micro'>
                  {[
                    event.type,
                    event.format === 'virtual' ? 'En ligne' : (event.location?.city ?? event.place),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>

              <Button
                label='Go'
                size='S'
                variant='plein'
                onPress={() => navigation.navigate('EventDetail', { eventId: event._id })}
              />
            </Glass>
          ))}
        </>
      )}

      {!token && <Button label='Se connecter' onPress={() => navigation.navigate('Login')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
  },
  details: { flex: 1, minWidth: 0 },
});
