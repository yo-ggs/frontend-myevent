import { useEffect, useRef, useState } from 'react';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import CityPicker from '../../components/explore/CityPicker';
import ExploreMap from '../../components/explore/ExploreMap';
import EventCardCover from '../../components/ui/EventCardCover';
import CoachMarks, { CoachStep, CoachTarget } from '../../components/CoachMarks';
import type { UserState } from '../../reducers/user';
import { colors, radius, space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';
import { LISTED_TYPES, typeLabel } from '../../utils/eventFormat';
import {
  MAX_EXPLORE_FILTERS,
  exploreParams,
  formatDateRange,
  formatExploreDistance,
  isPastExploreEvent,
} from '../../utils/explore';
import type { DateRange, ExploreCity, ExploreEvent, ExploreOrigin } from '../../utils/explore';

const EXPLORE_REFRESH_INTERVAL = 1_000;
const exploreTypes = [...LISTED_TYPES, 'autre'];

// Bulles d'aide de la 1re visite d'Explorer (components/CoachMarks)
const exploreTips: CoachStep[] = [
  {
    target: 'explore.view',
    title: 'Liste ou carte',
    text: 'Vois les events publics en liste, ou sur la carte autour de toi.',
    rounded: radius.pill,
  },
  {
    target: 'explore.search',
    title: 'Cherche un event',
    text: 'Tape un nom pour trouver un événement. Le calendrier filtre par date.',
  },
  {
    target: 'explore.filters',
    title: 'Filtre',
    text: 'Filtre par type ou par ville. Appuie sur un filtre choisi pour le retirer.',
  },
  {
    title: 'Ouvre un event',
    text: 'Appuie sur un event pour voir sa page et y participer.',
  },
  {
    target: 'explore.login',
    title: 'Connecte-toi',
    text: 'Pour créer tes events, participer et discuter, appuie sur « Se connecter » en bas de l’écran.',
  },
];

export default function ExploreScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const isTab = useRoute().name === 'ExploreTab';
  const insets = useSafeAreaInsets();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<string[]>([]); // types choisis (l'un ou l'autre)
  // plages de jours choisies (l'une ou l'autre) ; un seul jour : from = to
  const [dates, setDates] = useState<DateRange[]>([]);
  const [cities, setCities] = useState<ExploreCity[]>([]); // villes choisies (l'une ou l'autre)
  const [deviceLocation, setDeviceLocation] = useState<ExploreOrigin | null>(null);
  // dateFrom puis dateTo : deux calendriers à la suite pour choisir la plage
  const [picker, setPicker] = useState<'dateFrom' | 'dateTo' | 'type' | 'city' | null>(null);
  const askEndDate = useRef(false); // début validé → ouvrir le calendrier de fin à la fermeture
  const [events, setEvents] = useState<ExploreEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<'list' | 'map'>('list'); // « Liste / Carte » : même écran, mêmes filtres
  // Une seule ville : distances depuis elle. Plusieurs (ou aucune) : depuis la position de l'utilisateur.
  const city = cities.length === 1 ? cities[0] : null;
  const origin = city ?? deviceLocation;
  // 6 filtres au plus (types + villes + plages de dates) : au-delà, il faut en retirer un
  const filterCount = types.length + cities.length + dates.length;
  const lastRange = dates[dates.length - 1]; // plage en cours de choix (calendrier de fin)
  const filtersFull = filterCount >= MAX_EXPLORE_FILTERS;

  useEffect(() => {
    if (!isTab) return;
    return navigation.addListener('blur', () => {
      const state = navigation.getState();
      if (state && state.routes[state.index]?.name !== 'ExploreTab') {
        setQuery('');
        setTypes([]);
        setDates([]);
        setCities([]);
        setPicker(null);
        setView('list');
      }
    });
  }, [isTab, navigation]);

  // Position lue à l'ouverture et au retour de la carte (l'autorisation a pu y être donnée)
  useEffect(() => {
    if (view !== 'list') return;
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
  }, [view]);

  useEffect(() => {
    if (!isFocused || view !== 'list') return;

    let cancelled = false;
    let pending = false;
    setLoading(true);
    setError('');

    async function refresh(initial = false) {
      if (pending) return;
      pending = true;
      try {
        const data = await apiRequest<{ events: ExploreEvent[] }>(
          '/events/explore?' + exploreParams({ query, types, cities, dates, origin }),
          { token },
        );
        if (!cancelled) {
          setEvents(data.events);
          setError('');
        }
      } catch (error) {
        if (!cancelled && initial) {
          setError(error instanceof Error ? error.message : 'Recherche indisponible.');
        }
      } finally {
        pending = false;
        if (!cancelled && initial) setLoading(false);
      }
    }

    const searchTimer = setTimeout(() => void refresh(true), 300);
    const refreshTimer = setInterval(() => void refresh(), EXPLORE_REFRESH_INTERVAL);

    return () => {
      cancelled = true;
      clearTimeout(searchTimer);
      clearInterval(refreshTimer);
    };
  }, [isFocused, view, query, token, types, cities, dates, origin]);

  const now = Date.now();
  const visibleEvents = events.filter((event) => !isPastExploreEvent(event, now));

  // Vue « Carte » : plein écran, avec les critères de la liste (la barre d'onglets reste visible)
  if (view === 'map') {
    return (
      <ExploreMap
        query={query}
        types={types}
        cities={cities}
        dates={dates}
        withTabBar={isTab}
        onBack={() => setView('list')}
        onOpenEvent={(eventId) => navigation.navigate('EventDetail', { eventId })}
      />
    );
  }

  return (
    <Screen
      withTabBar={isTab}
      // pas connecté : « Se connecter » reste fixe en bas, la liste défile au-dessus
      footer={
        !token && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.l) }]}>
            <CoachTarget id='explore.login'>
              <Button label='Se connecter' onPress={() => navigation.navigate('Login')} />
            </CoachTarget>
          </View>
        )
      }
    >
      {/* paddingTop : le titre arrive à la même hauteur que sur l'Accueil (30 px, moins 2 px car
          le sélecteur Liste/Carte fait 40 px de haut et le titre 36 : il est centré dessus) */}
      <View style={[styles.heading, { paddingTop: 28 }]}>
        <AppText variant='titleXL' style={styles.headingTitle}>
          Explorer
        </AppText>
        <CoachTarget id='explore.view'>
          <Segmented
            options={[
              { value: 'list', label: 'Liste' },
              { value: 'map', label: 'Carte' },
            ]}
            value='list'
            onChange={(value) => setView(value === 'map' ? 'map' : 'list')}
          />
        </CoachTarget>
      </View>

      <CoachTarget id='explore.search' style={styles.heading}>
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
          // chaque appui ajoute une plage de dates
          onPress={() => !filtersFull && setPicker('dateFrom')}
        />
      </CoachTarget>

      {/* Boutons pour ajouter un filtre : toujours neutres, les filtres choisis sont dans les pastilles */}
      <CoachTarget id='explore.filters' style={styles.filters}>
        <Chip
          label='Type'
          style={styles.filter}
          onPress={() => !filtersFull && setPicker('type')}
        />
        <Chip
          label='Ville'
          style={styles.filter}
          onPress={() => !filtersFull && setPicker('city')}
        />
      </CoachTarget>
      {/* Filtres actifs : une pastille chacun, un appui la retire */}
      {filterCount > 0 && (
        <View style={styles.activeFilters}>
          {types.map((chosen) => (
            <Chip
              key={'type-' + chosen}
              active
              label={typeLabel(chosen) + ' ×'}
              onPress={() => setTypes((list) => list.filter((value) => value !== chosen))}
            />
          ))}
          {cities.map((chosen) => (
            <Chip
              key={'city-' + chosen.code}
              active
              label={chosen.name + ' ×'}
              onPress={() => setCities((list) => list.filter((value) => value.code !== chosen.code))}
            />
          ))}
          {dates.map((range, index) => (
            <Chip
              key={'dates-' + index}
              active
              label={formatDateRange(range) + ' ×'}
              onPress={() => setDates((list) => list.filter((_, i) => i !== index))}
            />
          ))}
        </View>
      )}
      {filtersFull && (
        <AppText variant='micro' style={styles.filtersHint}>
          {MAX_EXPLORE_FILTERS} filtres maximum : retire-en un pour en ajouter un autre.
        </AppText>
      )}

      <View style={styles.results}>
        {!loading && !error && (
          <>
            <AppText variant='number' style={styles.count}>
              {visibleEvents.length}
            </AppText>
            <AppText variant='small' style={styles.resultsLabel}>
              {(visibleEvents.length === 1 ? 'événement' : 'événements') +
                (city
                  ? ' près de ' + city.name
                  : cities.length > 1
                    ? ' à ' + cities.map((chosen) => chosen.name).join(', ')
                    : origin
                      ? ' près de toi'
                      : '')}
            </AppText>
          </>
        )}
      </View>

      {loading && <AppText>Recherche en cours…</AppText>}
      {!!error && <AppText accessibilityRole='alert'>{error}</AppText>}
      {!loading && !error && visibleEvents.length === 0 && <AppText>Aucun événement trouvé.</AppText>}
      {!loading &&
        !error &&
        visibleEvents.map((event, index) => (
          <Pressable
            key={event._id}
            accessibilityRole='button'
            accessibilityLabel={event.title}
            onPress={() => navigation.navigate('EventDetail', { eventId: event._id })}
          >
            <Glass style={styles.card}>
              <EventCardCover url={event.coverImage?.url} />
              {event.date && (
                <DateBadge date={event.date} variant={index % 2 === 0 ? 'rose' : 'prune'} />
              )}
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
            </Glass>
          </Pressable>
        ))}

      {/* Nouvelle plage de dates : calendrier « début » puis, à sa fermeture, calendrier « fin ».
          Annuler la fin → la plage est le seul jour de début */}
      <DateTimePickerModal
        isVisible={picker === 'dateFrom' || picker === 'dateTo'}
        mode='date'
        date={(picker === 'dateTo' ? lastRange?.from : undefined) ?? new Date()}
        // Mêmes réglages que la date à la création d'un event (CreateEventScreen)
        // on cherche une sortie à venir ; la fin ne peut pas être avant le début
        minimumDate={picker === 'dateTo' && lastRange ? lastRange.from : new Date()}
        display={Platform.OS === 'ios' ? 'inline' : 'default'}
        locale='fr-FR'
        themeVariant='light'
        isDarkModeEnabled={false}
        accentColor={colors.rose}
        confirmTextIOS={picker === 'dateTo' ? 'Valider la fin' : 'Valider le début'}
        cancelTextIOS='Annuler'
        onConfirm={(value) => {
          if (picker === 'dateFrom') {
            // nouvelle plage à la fin de la liste : un seul jour tant que la fin n'est pas choisie
            setDates((list) => [...list, { from: value, to: value }]);
            askEndDate.current = true;
          } else {
            // fin de la dernière plage ajoutée
            setDates((list) =>
              list.map((range, i) => (i === list.length - 1 ? { ...range, to: value } : range)),
            );
          }
          setPicker(null);
        }}
        onCancel={() => setPicker(null)}
        // la fenêtre est fermée : on peut ouvrir la suivante (setTimeout : Android ouvre un nouveau dialogue)
        onHide={() => {
          if (!askEndDate.current) return;
          askEndDate.current = false;
          setTimeout(() => setPicker('dateTo'), 0);
        }}
      />

      {/* Fenêtre « Ville » : champ fixe, villes en lignes, au-dessus du clavier */}
      <CityPicker
        visible={picker === 'city'}
        selected={cities}
        // « Toutes les villes » : plus de filtre ville ; une ville : ajoutée si elle n'y est pas déjà
        onSelect={(chosen) =>
          setCities((list) =>
            !chosen
              ? []
              : list.some((value) => value.code === chosen.code)
                ? list
                : [...list, chosen],
          )
        }
        onClose={() => setPicker(null)}
      />

      <Modal
        visible={picker === 'type'}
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
              <AppText variant='titleM'>Type d’événement</AppText>
              <IconButton icon='x' label='Fermer le filtre' onPress={() => setPicker(null)} />
            </View>
            <ScrollView contentContainerStyle={styles.options}>
              <Chip
                label='Tous les types'
                active={types.length === 0}
                onPress={() => {
                  setTypes([]);
                  setPicker(null);
                }}
              />
              {/* Type déjà choisi (rose) : un appui le retire ; sinon il est ajouté */}
              {exploreTypes.map((option) => (
                <Chip
                  key={option}
                  label={typeLabel(option)}
                  active={types.includes(option)}
                  onPress={() => {
                    setTypes((list) =>
                      list.includes(option)
                        ? list.filter((value) => value !== option)
                        : [...list, option],
                    );
                    setPicker(null);
                  }}
                />
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 1re visite : bulles d'aide, une fois la recherche faite */}
      <CoachMarks screen='explore' steps={exploreTips} ready={!loading} />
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
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  filtersHint: { color: colors.textSecondary, textAlign: 'center' },
  // « 12 événements près de toi » : centré dans l'écran
  results: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space.xs },
  resultsLabel: { flexShrink: 1 }, // un nom de ville long passe à la ligne au lieu de déborder
  count: { color: colors.rose },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m },
  details: { flex: 1, minWidth: 0, gap: space.xs },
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
  footer: { paddingHorizontal: 20, paddingTop: space.s },
});
