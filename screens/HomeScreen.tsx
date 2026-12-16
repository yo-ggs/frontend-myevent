import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import CountdownDigits from '../components/publications/CountdownDigits';
import EventCardCover from '../components/ui/EventCardCover';
import CoachMarks, { CoachStep, CoachTarget } from '../components/CoachMarks';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  Button,
  Chip,
  DateBadge,
  Glass,
  IconButton,
  LogoMark,
  Prune,
  Screen,
} from '../components/ui';
import type { UserState } from '../reducers/user';
import { colors, radius, space } from '../styles/theme';

import { apiRequest, BACKEND_URL } from '../utils/api';

type MyEvent = {
  _id: string;
  title: string;
  date?: string | null;
  format?: 'inPerson' | 'virtual';
  location?: { address?: string; city?: string } | null;
  place?: string | null;
  myRole: 'organiser' | 'coorganiser' | 'guest';
  myStatus: 'invited' | 'accepted';
  coverImage?: { url?: string } | null;
  organiser?: { firstname?: string; lastname?: string } | null;
};

const eventFilters = [
  { value: 'all', label: 'Tous mes events', empty: 'Aucun événement pour le moment.' },
  { value: 'invited', label: 'Je participe', empty: 'Aucune invitation pour le moment.' },
  {
    value: 'organised',
    label: 'J’organise',
    empty: 'Tu n’organises aucun événement pour le moment.',
  },
] as const;

type EventFilter = (typeof eventFilters)[number];

// Bulles d'aide de la 1re visite de l'Accueil (components/CoachMarks)
const homeTips: CoachStep[] = [
  {
    target: 'home.create',
    title: 'Crée ton premier event',
    text: 'Anniversaire, apéro, mariage… Appuie ici pour créer un événement et inviter tes proches.',
  },
  {
    target: 'home.search',
    title: 'Trouve des events publics',
    text: 'Découvre les événements publics autour de toi, en liste ou sur une carte.',
  },
  {
    target: 'home.filters',
    title: 'Tes events',
    text: 'Ceux que tu organises et ceux où tu es invité s’affichent ici. Les filtres les trient, la boîte ouvre les archives.',
  },
  {
    target: 'tab.Notifications',
    title: 'Tes notifications',
    text: 'Invitations, réponses et nouveaux messages arrivent ici. Une pastille te prévient.',
  },
];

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
    : event.location?.address || event.location?.city || event.place || 'Lieu à préciser';
}

function EventCard({
  event,
  index,
  archived = false,
  onPress,
}: {
  event: MyEvent;
  index: number;
  archived?: boolean;
  onPress: () => void;
}) {
  const organiser = [event.organiser?.firstname, event.organiser?.lastname]
    .filter(Boolean)
    .join(' ');
  return (
    <Pressable accessibilityRole='button' onPress={onPress}>
      <Glass rounded={radius.l} style={styles.eventRow}>
        <EventCardCover url={event.coverImage?.url} dimmed={archived} />
        {event.date && Number.isFinite(eventTime(event)) && (
          <DateBadge
            date={event.date}
            variant={archived ? 'muted' : index % 2 === 0 ? 'rose' : 'prune'}
          />
        )}
        <View style={styles.eventText}>
          {archived && (
            <AppText variant='micro' style={styles.archiveStatus}>
              {event.myRole === 'organiser'
                ? 'Terminé : j’ai organisé'
                : 'Terminé : j’ai participé'}
            </AppText>
          )}
          <AppText variant='cardTitle'>{event.title}</AppText>
          <AppText variant='small' style={styles.muted}>
            {eventPlace(event)}
            {organiser ? ' · par ' + organiser : ''}
          </AppText>
        </View>
      </Glass>
    </Pressable>
  );
}

// Hauteur du bloc date + titre : 18 (small) + 4 (space.xs) + 36 (titleXL)
const LOGO_SIZE = 18 + space.xs + 36;

// Titre sur une ligne : s'il est plus large que l'écran, il défile en aller-retour
function ScrollingTitle({ text }: { text: string }) {
  const [boxWidth, setBoxWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const overflow = textWidth - boxWidth; // nombre de pixels cachés

  useEffect(() => {
    x.setValue(0);
    if (boxWidth === 0 || overflow <= 0) return; // le titre tient : rien à faire

    const duration = overflow * 30; // environ 33 px par seconde
    const easing = Easing.inOut(Easing.quad);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1500),
        Animated.timing(x, { toValue: -overflow, duration, easing, useNativeDriver: true }),
        Animated.delay(1500),
        Animated.timing(x, { toValue: 0, duration, easing, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [overflow, boxWidth]);

  return (
    <ScrollView
      horizontal
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
    >
      <Animated.View
        style={{ transform: [{ translateX: x }] }}
        onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
      >
        <AppText variant='titleXL'>{text}</AppText>
      </Animated.View>
    </ScrollView>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { profile, token } = useSelector((state: { user: UserState }) => state.user.value);
  const [events, setEvents] = useState<MyEvent[]>([]);
  const [now, setNow] = useState(Date.now);
  const [filter, setFilter] = useState<EventFilter>(eventFilters[0]);
  const [archivesOpen, setArchivesOpen] = useState(false);
  const [archiveFilter, setArchiveFilter] = useState<'organised' | 'participated'>('organised');
  const [loading, setLoading] = useState(true);
  const [bursts, setBursts] = useState(0); // nombre d'appuis sur le logo (0 : pas encore touché)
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

          const data = await apiRequest<{ events: MyEvent[] }>('/events/me', {
            token,
            signal: controller.signal,
          });
          if (!Array.isArray(data.events)) throw new Error('Impossible de charger tes événements.');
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
  const nextEvent = events.find((event) => event.myStatus !== 'invited' && eventTime(event) > now);
  const nextEventCover = nextEvent?.coverImage?.url?.trim();
  const archivedEvents = events
    .filter((event) => {
      const organised = event.myRole === 'organiser';
      return (
        eventTime(event) <= now &&
        (archiveFilter === 'organised' ? organised : !organised && event.myStatus === 'accepted')
      );
    })
    .sort((a, b) => eventTime(b) - eventTime(a));
  const visibleEvents = events
    .filter((event) => !(eventTime(event) <= now))
    .filter(
      (event) =>
        filter.value === 'all' ||
        (filter.value === 'organised'
          ? event.myRole === 'organiser'
          : event.myRole !== 'organiser'),
    );
  const today = todayFormat.format(now);
  const firstname = profile?.firstname?.trim();

  function openEvent(eventId: string) {
    navigation.navigate('EventDetail', { eventId });
  }

  return (
    <Screen withTabBar gap={space.m}>
      <View style={styles.heading}>
        <View style={styles.greeting}>
          <AppText variant='small' style={styles.muted}>
            {today.charAt(0).toUpperCase() + today.slice(1)}
          </AppText>
          <ScrollingTitle text={firstname ? `Salut ${firstname}` : 'Salut !'} />
        </View>
        <Pressable
          accessibilityRole='button'
          accessibilityLabel='Confettis'
          onPress={() => setBursts((n) => n + 1)}
        >
          {/* Chaque appui change la key : le logo repart de zéro et lance ses confettis sur place,
              sans fenêtre par-dessus l'écran (le reste de la page reste utilisable) */}
          <LogoMark
            key={bursts}
            size={LOGO_SIZE}
            square={false}
            animation={bursts > 0 ? 'explosion' : 'popFloat'}
            sound={bursts > 0} // le pop seulement quand on appuie, pas à chaque retour sur l'Accueil
          />
        </Pressable>
      </View>

      <CoachTarget id='home.search'>
        <Button
          label='Rechercher un event'
          variant='verre'
          icon='search'
          onPress={() => navigation.navigate('TabNavigator', { screen: 'ExploreTab' })}
        />
      </CoachTarget>
      <CoachTarget id='home.create'>
        <Button
          label='Créer nouvel event'
          icon='plus'
          onPress={() => navigation.navigate('CreateEvent')}
        />
      </CoachTarget>

      {loading && <AppText style={styles.muted}>Chargement de tes événements…</AppText>}
      {!!error && <AppText accessibilityRole='alert'>{error}</AppText>}

      {nextEvent && (
        <Pressable accessibilityRole='button' onPress={() => openEvent(nextEvent._id)}>
          <Prune>
            <Image
              source={
                nextEventCover ? { uri: nextEventCover } : require('../assets/background.png')
              }
              style={[styles.heroImage, nextEventCover && styles.heroCover]}
              pointerEvents='none'
              resizeMode='cover'
              accessible={false}
            />
            <View style={styles.hero}>
              <View style={styles.sectionHeading}>
                <AppText variant='label' style={styles.onPruneSecondary}>
                  Prochain event
                </AppText>
              </View>
              <AppText variant='titleL' style={styles.onPrune}>
                {nextEvent.title}
              </AppText>
              <AppText variant='small' style={styles.onPruneSecondary}>
                {eventFormat.format(eventTime(nextEvent))} · {eventPlace(nextEvent)}
              </AppText>
              <CountdownDigits target={eventTime(nextEvent)} now={now} />
            </View>
          </Prune>
        </Pressable>
      )}

      <CoachTarget id='home.filters'>
        <ScrollView horizontal contentContainerStyle={styles.filters}>
          {eventFilters.map((option) => (
            <Chip
              key={option.value}
              compact
              label={option.label}
              active={option.value === filter.value}
              onPress={() => setFilter(option)}
            />
          ))}
          <IconButton
            icon='archive'
            size={34}
            label='Ouvrir les archives'
            onPress={() => setArchivesOpen(true)}
          />
        </ScrollView>
      </CoachTarget>

      {!loading && !error && visibleEvents.length === 0 && (
        <AppText style={styles.muted}>{filter.empty}</AppText>
      )}

      {visibleEvents.map((event, index) => (
        <EventCard
          key={event._id}
          event={event}
          index={index}
          onPress={() => openEvent(event._id)}
        />
      ))}

      <Modal
        visible={archivesOpen}
        transparent
        animationType='slide'
        onRequestClose={() => setArchivesOpen(false)}
      >
        <View style={styles.modal}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setArchivesOpen(false)}
            accessible={false}
          />
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.m) }]}
          >
            <View style={styles.sectionHeading}>
              <AppText variant='titleM' accessibilityRole='header'>
                Archives
              </AppText>
              <IconButton
                icon='x'
                size={34}
                label='Fermer les archives'
                onPress={() => setArchivesOpen(false)}
              />
            </View>
            <View style={styles.archiveFilters}>
              <Chip
                label='J’ai organisé'
                active={archiveFilter === 'organised'}
                onPress={() => setArchiveFilter('organised')}
              />
              <Chip
                label='J’ai participé'
                active={archiveFilter === 'participated'}
                onPress={() => setArchiveFilter('participated')}
              />
            </View>
            <FlatList
              data={archivedEvents}
              keyExtractor={(event) => event._id}
              contentContainerStyle={styles.archiveList}
              ListEmptyComponent={
                <AppText style={styles.muted}>
                  {loading
                    ? 'Chargement des événements…'
                    : error || 'Aucun événement terminé dans ce filtre.'}
                </AppText>
              }
              renderItem={({ item, index }) => (
                <EventCard
                  event={item}
                  index={index}
                  archived
                  onPress={() => {
                    setArchivesOpen(false);
                    openEvent(item._id);
                  }}
                />
              )}
            />
          </View>
        </View>
      </Modal>

      {/* 1re visite : bulles d'aide, une fois les events chargés */}
      <CoachMarks screen='home' steps={homeTips} ready={!loading} />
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
  heroImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', opacity: 0.26 },
  heroCover: { opacity: 0.55 },
  hero: { padding: space.l, gap: space.s },
  onPrune: { color: colors.onPrune },
  onPruneSecondary: { color: colors.onPruneSecondary },
  filters: { alignItems: 'center', gap: space.xs, paddingRight: space.xs },
  modal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,16,34,0.35)' },
  sheet: {
    height: '75%',
    backgroundColor: colors.page,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.l,
    gap: space.m,
  },
  archiveFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  archiveList: { gap: space.s, paddingBottom: space.s },
  archiveStatus: { color: '#A81858' },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m },
  eventText: { flex: 1, gap: space.xs },
});
