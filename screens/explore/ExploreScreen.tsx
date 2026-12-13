import { useEffect, useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import * as Location from 'expo-location';

import {
  AppText,
  Button,
  Chip,
  DateBadge,
  Glass,
  IconButton,
  Screen,
  SearchBar,
  Segmented,
} from '../../components/ui';
import type { UserState } from '../../reducers/user';
import { colors, radius, space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';
import { LISTED_TYPES, typeLabel } from '../../utils/eventFormat';
import { formatExploreDistance, searchExploreCities } from '../../utils/explore';
import type { ExploreCity, ExploreEvent, ExploreOrigin } from '../../utils/explore';

const exploreTypes = [...LISTED_TYPES, 'autre'];

export default function ExploreScreen() {
  const navigation = useNavigation();
  const isTab = useRoute().name === 'ExploreTab';
  const insets = useSafeAreaInsets();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [city, setCity] = useState<ExploreCity | null>(null);
  const [deviceLocation, setDeviceLocation] = useState<ExploreOrigin | null>(null);
  const [picker, setPicker] = useState<'date' | 'type' | 'city' | null>(null);
  const [cityQuery, setCityQuery] = useState('');
  const [cities, setCities] = useState<ExploreCity[]>([]);
  const [cityStatus, setCityStatus] = useState('');
  const [events, setEvents] = useState<ExploreEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const origin = city ?? deviceLocation;

  useEffect(() => {
    if (!isTab) return;
    return navigation.addListener('blur', () => {
      const state = navigation.getState();
      if (state && state.routes[state.index]?.name !== 'ExploreTab') {
        setQuery('');
        setType('');
        setDate(null);
        setCity(null);
        setPicker(null);
      }
    });
  }, [isTab, navigation]);

  useEffect(() => {
    let cancelled = false;
    async function readLocation() {
      const { granted } = await Location.getForegroundPermissionsAsync();
      if (!granted || cancelled) return;
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (!cancelled) setDeviceLocation({ latitude: coords.latitude, longitude: coords.longitude });
    }
    void readLocation().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (picker !== 'city') return;
    const search = cityQuery.trim();
    setCities([]);
    setCityStatus('');
    if (search.length < 2) return;

    const controller = new AbortController();
    setCityStatus('Recherche des villes…');
    const timer = setTimeout(async () => {
      try {
        const results = await searchExploreCities(search, controller.signal);
        if (!controller.signal.aborted) {
          setCities(results);
          setCityStatus(results.length ? '' : 'Aucune ville trouvée.');
        }
      } catch {
        if (!controller.signal.aborted) setCityStatus('Recherche de villes indisponible.');
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery, picker]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query.trim() });
        if (type) params.set('type', type);
        if (city) params.set('city', city.name);
        if (date) {
          const start = new Date(date);
          start.setHours(0, 0, 0, 0);
          const end = new Date(start);
          end.setDate(end.getDate() + 1);
          params.set('dateFrom', start.toISOString());
          params.set('dateTo', end.toISOString());
        }
        if (origin) {
          params.set('lat', String(origin.latitude));
          params.set('lng', String(origin.longitude));
        }

        const data = await apiRequest<{ events: ExploreEvent[] }>(
          '/events/explore?' + params.toString(),
          { token },
        );
        if (!cancelled) setEvents(data.events);
      } catch (error) {
        if (!cancelled)
          setError(error instanceof Error ? error.message : 'Recherche indisponible.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, token, type, city, date, origin]);

  return (
    <Screen withTabBar={isTab}>
      <View style={styles.heading}>
        <AppText variant='titleL' style={styles.headingTitle}>
          Explorer
        </AppText>
        <Segmented
          options={[
            { value: 'list', label: 'Liste' },
            { value: 'map', label: 'Carte' },
          ]}
          value='list'
          onChange={(view) => {
            if (view === 'map') navigation.navigate('ExploreMap');
          }}
        />
      </View>

      <View style={styles.heading}>
        <Glass rounded={radius.l} style={styles.search}>
          <SearchBar
            placeholder='Rechercher un événement'
            accessibilityLabel='Rechercher un événement'
            value={query}
            onChangeText={setQuery}
            maxLength={100}
          />
        </Glass>
        <IconButton
          icon='calendar'
          label='Filtrer par date'
          variant={date ? 'rose' : 'verre'}
          onPress={() => setPicker('date')}
        />
      </View>

      <View style={styles.filters}>
        <Chip
          label={type ? typeLabel(type) : 'Type'}
          active={!!type}
          style={styles.filter}
          onPress={() => setPicker('type')}
        />
        <Chip
          label={city?.name ?? 'Ville'}
          active={!!city}
          style={styles.filter}
          onPress={() => {
            setCityQuery('');
            setPicker('city');
          }}
        />
      </View>
      {date && (
        <Chip
          active
          label={date.toLocaleDateString('fr-FR') + ' ×'}
          onPress={() => setDate(null)}
          style={styles.dateChip}
        />
      )}

      <View style={styles.results}>
        {!loading && !error && (
          <>
            <AppText variant='number' style={styles.count}>
              {events.length}
            </AppText>
            <AppText variant='small' style={styles.resultsLabel}>
              {(events.length === 1 ? 'événement' : 'événements') +
                (city ? ' près de ' + city.name : origin ? ' près de toi' : '')}
            </AppText>
          </>
        )}
      </View>

      {loading && <AppText>Recherche en cours…</AppText>}
      {!!error && <AppText accessibilityRole='alert'>{error}</AppText>}
      {!loading && !error && events.length === 0 && <AppText>Aucun événement trouvé.</AppText>}
      {!loading &&
        !error &&
        events.map((event) => (
          <Glass key={event._id} style={styles.card}>
            {event.date && <DateBadge date={event.date} variant='prune' />}
            <View style={styles.details}>
              <AppText variant='cardTitle' numberOfLines={2}>
                {event.title}
              </AppText>
              <AppText variant='micro'>
                {[
                  typeLabel(event.type),
                  event.format === 'virtual' ? 'En ligne' : (event.location?.city ?? event.place),
                  event.distanceMeters != null ? formatExploreDistance(event.distanceMeters) : '',
                  event.participantsCount != null
                    ? event.participantsCount +
                      (event.participantsCount === 1 ? ' participant' : ' participants')
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
            <Button
              label='Voir'
              size='S'
              variant='plein'
              onPress={() => navigation.navigate('EventDetail', { eventId: event._id })}
            />
          </Glass>
        ))}

      {!token && <Button label='Se connecter' onPress={() => navigation.navigate('Login')} />}

      <DateTimePickerModal
        isVisible={picker === 'date'}
        mode='date'
        date={date ?? new Date()}
        onConfirm={(value) => {
          setPicker(null);
          setDate(value);
        }}
        onCancel={() => setPicker(null)}
      />

      <Modal
        visible={picker === 'type' || picker === 'city'}
        transparent
        animationType='slide'
        onRequestClose={() => setPicker(null)}
      >
        <View style={styles.modal}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessible={false}
            onPress={() => setPicker(null)}
          />
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.l) }]}
          >
            <View style={styles.heading}>
              <AppText variant='titleM'>{picker === 'type' ? 'Type d’événement' : 'Ville'}</AppText>
              <IconButton icon='x' label='Fermer le filtre' onPress={() => setPicker(null)} />
            </View>
            <ScrollView keyboardShouldPersistTaps='handled' contentContainerStyle={styles.options}>
              {picker === 'type' ? (
                <>
                  <Chip
                    label='Tous les types'
                    active={!type}
                    onPress={() => {
                      setType('');
                      setPicker(null);
                    }}
                  />
                  {exploreTypes.map((option) => (
                    <Chip
                      key={option}
                      label={typeLabel(option)}
                      active={option === type}
                      onPress={() => {
                        setType(option);
                        setPicker(null);
                      }}
                    />
                  ))}
                </>
              ) : (
                <>
                  <SearchBar
                    placeholder='Rechercher une ville'
                    accessibilityLabel='Rechercher une ville'
                    value={cityQuery}
                    onChangeText={setCityQuery}
                    maxLength={100}
                  />
                  <Chip
                    label='Toutes les villes'
                    active={!city}
                    onPress={() => {
                      setCity(null);
                      setPicker(null);
                    }}
                  />
                  {!!cityStatus && <AppText variant='small'>{cityStatus}</AppText>}
                  {cities.map((option) => (
                    <Chip
                      key={option.code}
                      label={option.name + ' (' + option.department + ')'}
                      active={city?.code === option.code}
                      onPress={() => {
                        setCity(option);
                        setPicker(null);
                      }}
                    />
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
    flexWrap: 'wrap',
  },
  headingTitle: { flexShrink: 1 },
  search: { flex: 1, minWidth: 0 },
  filters: { flexDirection: 'row', gap: space.s },
  filter: { flex: 1, minWidth: 0 },
  dateChip: { alignSelf: 'flex-start' },
  results: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  resultsLabel: { flex: 1 },
  count: { color: colors.rose },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.m },
  details: { flex: 1, minWidth: 0 },
  modal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,16,34,0.35)' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.page,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.l,
    gap: space.m,
  },
  options: { gap: space.s },
});
