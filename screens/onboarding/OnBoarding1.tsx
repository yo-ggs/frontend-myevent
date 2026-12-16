import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, View } from 'react-native';
import OnboardingSlide from '../../components/OnboardingSlide';
import ParticipationButtons from '../../components/event/ParticipationButtons';
import Pill from '../../components/event/Pill';
import PublicationCard from '../../components/publications/PublicationCard';
import CountdownCard from '../../components/publications/CountdownCard';
import {
  AppText,
  AvatarStack,
  Button,
  Glass,
  Icon,
  IconButton,
  MarqueeText,
  Prune,
} from '../../components/ui';
import { EventDetailResponse, Publication } from '../../types/event';
import { apiRequest } from '../../utils/api';
import { formatLongDate, typeLabel } from '../../utils/eventFormat';
import type { ExploreEvent } from '../../utils/explore';
import { colors, neon, radius } from '../../styles/theme';

// Largeur à laquelle la page d'event est dessinée (comme sur un vrai téléphone), puis réduite
const PHONE_CONTENT_WIDTH = 360;
const FOOTER_HEIGHT = 74; // bouton « Messagerie de l'event », fixé en bas comme dans l'app
const PAUSE = 1000; // ms en haut et en bas
const SCROLL = 6000; // ms pour descendre (ou remonter) toute la page

type DemoEvent = {
  cover: ImageSourcePropType;
  title: string;
  type: string;
  place: string;
  text: string;
  date?: string; // vrai event : sa date (sinon, dans 10 jours)
  organiser?: string;
  isPrivate: boolean;
  // Vrai event : ses publications et ses invités. Absents pour les events d'exemple,
  // qui gardent le sondage, le post et les invités de démonstration.
  publications?: Publication[];
  guests?: Guests;
};
type Guests = { count: number; names: string[]; uris: (string | undefined)[] };
const MAX_EVENTS = 10;
const MAX_FEED = 2; // publications montrées sous les invités
const GENERIC_TEXT = 'Rejoins l’event et ramène ta bonne humeur !';

// Events montrés à tour de rôle : on passe au suivant à chaque fois que la page est remontée.
// Ces 2 events d'exemple servent quand le backend ne répond pas ou n'a aucun event public avec photo.
const EVENTS: DemoEvent[] = [
  {
    cover: require('../../assets/images/event-rooftop.jpg'),
    title: 'Soirée rooftop',
    type: 'Soirée',
    place: 'Le Perchoir · Lyon',
    text: 'Une soirée entre amis sur le rooftop ! Ramène ta bonne humeur.',
    organiser: 'Lou Martin',
    isPrivate: true,
  },
  {
    cover: require('../../assets/images/onboarding-create.jpg'),
    title: 'Anniversaire de Lou',
    type: 'Anniversaire',
    place: 'Chez Lou · Lyon',
    text: 'On fête les 30 ans de Lou ! Ramène ta bonne humeur.',
    organiser: 'Lou Martin',
    isPrivate: true,
  },
];

// Events publics à venir créés dans l'app, avec une photo (GET /events/explore, sans token)
function toDemoEvent(event: ExploreEvent): DemoEvent {
  return {
    cover: { uri: event.coverImage?.url ?? '' },
    title: event.title,
    type: typeLabel(event.type),
    place: event.format === 'virtual' ? 'En ligne' : (event.location?.city ?? event.place ?? ''),
    text: GENERIC_TEXT,
    date: event.date ?? undefined,
    isPrivate: false,
    publications: [],
    guests: { count: event.participantsCount ?? 0, names: [], uris: [] },
  };
}

// Détails d'un vrai event : GET /events/:id + GET /events/:id/publications (publics, sans token)
async function loadDetails(base: ExploreEvent): Promise<DemoEvent> {
  const event = toDemoEvent(base);
  try {
    const [detail, feed] = await Promise.all([
      apiRequest<EventDetailResponse>(`/events/${base._id}`),
      apiRequest<{ publications: Publication[] }>(`/events/${base._id}/publications`),
    ]);
    const organiser = detail.event.organiser;
    const shown = (detail.participants ?? []).slice(0, 4); // null : liste cachée par l'organisateur
    return {
      ...event,
      text: detail.event.description?.trim() || GENERIC_TEXT,
      organiser: organiser ? `${organiser.firstname} ${organiser.lastname}` : undefined,
      publications: feed.publications,
      guests: {
        count: detail.participantsCount,
        names: shown.map((p) => `${p.user.firstname} ${p.user.lastname}`),
        uris: shown.map((p) => p.user.avatar?.url),
      },
    };
  } catch {
    return event; // détails indisponibles : infos de la liste seulement
  }
}

const LOU = { _id: 'lou', firstname: 'Lou', lastname: 'Martin' };
const DEMO_GUESTS: Guests = {
  count: 18,
  names: ['Lou Martin', 'Jade Dupont', 'Karim Benali', 'Sam Laurent'],
  uris: [],
};

// Date de l'event d'exemple : dans 10 jours à 20 h (le compte à rebours est toujours juste)
function eventDate() {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  d.setHours(20, 0, 0, 0);
  return d.toISOString();
}

// Publications d'exemple : un compte à rebours, un sondage et un post (mêmes cartes que sur la page d'un event)
function demoPublications(date: string): Publication[] {
  const votes = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
  return [
    {
      _id: 'countdown',
      event: 'demo',
      author: LOU,
      kind: 'countdown',
      countdownText: 'Jour J',
      countdownTo: date,
      createdAt: date,
    },
    {
      _id: 'poll',
      event: 'demo',
      author: LOU,
      kind: 'poll',
      createdAt: date,
      poll: {
        question: 'On mange quoi ?',
        multipleChoice: false,
        options: [
          { _id: 'a', label: 'Pizza', votes: votes(6, 'a') },
          { _id: 'b', label: 'Sushis', votes: votes(4, 'b') },
          { _id: 'c', label: 'Burgers', votes: votes(2, 'c') },
        ],
      },
    },
    {
      _id: 'post',
      event: 'demo',
      author: LOU,
      kind: 'post',
      createdAt: date,
      post: { content: 'Qui ramène les bougies ?', media: [], likes: votes(5, 'l'), comments: [] },
    },
  ];
}

// Page 2 · Inviter : un faux téléphone qui fait défiler toute la page d'un event, en boucle.
// La page est faite avec les composants de la vraie page d'un event (components/event/EventPage).
export default function OnBoarding1({ width }: { width: number }) {
  // Taille du faux téléphone (même calcul que la page 4) et réduction de la page pour y tenir
  const visualHeight = Math.round((width - 40) * 0.83);
  const phoneWidth = Math.round((width - 40) * 0.72);
  const phoneHeight = visualHeight - 24;
  const scale = phoneWidth / PHONE_CONTENT_WIDTH;
  const viewport = phoneHeight / scale - FOOTER_HEIGHT; // hauteur visible de la page (taille réelle)

  const [date] = useState(eventDate);
  const [contentHeight, setContentHeight] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const [events, setEvents] = useState(EVENTS);
  const [eventIndex, setEventIndex] = useState(0); // event de l'image et du titre
  const [body, setBody] = useState(EVENTS[0]); // event du reste de la page (sous l'image)
  const pendingEvents = useRef<DemoEvent[] | null>(null); // vrais events arrivés pendant le défilement
  const scrolled = useRef(false); // la page a déjà commencé à descendre

  // Charge les events publics à venir de l'app (seulement ceux avec une photo)
  useEffect(() => {
    let cancelled = false;
    apiRequest<{ events: ExploreEvent[] }>('/events/explore')
      .then(async (data) => {
        const real = data.events.filter((e) => e.coverImage?.url).slice(0, MAX_EVENTS);
        if (!real.length) return;
        const loaded = await Promise.all(real.map(loadDetails)); // détails des events en parallèle
        if (!cancelled) {
          if (scrolled.current) {
            pendingEvents.current = loaded; // remplacés en bas, quand l'image n'est plus visible
          } else {
            setEvents(loaded);
            setEventIndex(0);
            setBody(loaded[0]);
          }
        }
      })
      .catch(() => {}); // backend injoignable : on garde les events d'exemple
    return () => {
      cancelled = true;
    };
  }, []);

  const event = events[eventIndex % events.length]; // image, titre, pastilles
  const head = useRef(event);
  head.current = event;
  const shownDate = body.date ?? date;
  const publications = useMemo(
    () => body.publications ?? demoPublications(shownDate),
    [body.publications, shownDate],
  );
  const guests = body.guests ?? DEMO_GUESTS;

  // Comme sur la page d'un event : le compte à rebours le plus récent à part,
  // puis le fil (l'épinglé d'abord, puis du plus récent au plus ancien)
  const countdown = publications.find((p) => p.kind === 'countdown');
  const feed = publications
    .filter((p) => p.kind !== 'countdown')
    .sort(
      (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, MAX_FEED);

  // Défilement en boucle : pause en haut, descente, event suivant (l'image n'est plus visible),
  // pause en bas, remontée. La distance est lue dans une ref : si le nouvel event change un peu
  // la hauteur de la page, l'animation n'est pas relancée.
  const distance = useRef(0);
  distance.current = contentHeight - viewport;
  const canScroll = contentHeight - viewport > 0;
  useEffect(() => {
    if (!canScroll) return;
    const move = (toValue: number) =>
      Animated.timing(scrollY, {
        toValue,
        duration: SCROLL,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    let stopped = false;
    let current: Animated.CompositeAnimation | undefined;
    const run = (animation: Animated.CompositeAnimation, then: () => void) => {
      current = animation;
      animation.start(({ finished }) => {
        if (finished && !stopped) then();
      });
    };
    const atBottom = () => {
      // En bas : l'image et le titre ne sont plus visibles, ils passent à l'event suivant
      if (pendingEvents.current) {
        setEvents(pendingEvents.current);
        setEventIndex(0);
        pendingEvents.current = null;
      } else {
        setEventIndex((i) => i + 1); // le modulo est fait à l'affichage
      }
      run(Animated.sequence([Animated.delay(PAUSE), move(0)]), atTop);
    };
    const atTop = () => {
      // En haut : seuls l'image et le titre sont visibles, le reste de la page suit l'event
      setBody(head.current);
      cycle();
    };
    const cycle = () => {
      run(Animated.delay(PAUSE), () => {
        scrolled.current = true;
        run(move(-distance.current), atBottom);
      });
    };
    cycle();
    return () => {
      stopped = true;
      current?.stop();
    };
  }, [canScroll]);

  return (
    <OnboardingSlide
      width={width}
      kicker="02 / Inviter"
      title="Invite tes proches. Organisez à plusieurs."
      text="Privé ou public, invite tes amis dans l’app ou partage un lien. Des coorganisateurs peuvent t’aider."
      visual={
        // pointerEvents none : rien n'est touchable, le glissement du doigt va à l'onboarding
        <View pointerEvents="none" style={{ flex: 1 }}>
          <Prune rounded={radius.xl} style={{ flex: 1, alignItems: 'center', paddingTop: 24 }}>
            {/* Téléphone : coupé en bas par l'arrondi du cadre */}
            <View
              style={{
                width: phoneWidth,
                height: phoneHeight,
                backgroundColor: colors.page,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                overflow: 'hidden',
              }}
            >
              {/* Page en taille réelle, réduite depuis le coin en haut à gauche */}
              <View
                style={{
                  width: PHONE_CONTENT_WIDTH,
                  height: phoneHeight / scale,
                  transform: [{ scale }],
                  transformOrigin: 'top left',
                }}
              >
                {/* La page de l'event, qui défile */}
                <View style={{ height: viewport, overflow: 'hidden' }}>
                  <Animated.View
                    onLayout={(e) => setContentHeight(e.nativeEvent.layout.height)}
                    style={{ padding: 16, gap: 12, transform: [{ translateY: scrollY }] }}
                  >
                    {/* En-tête : retour · titre néon · modifier */}
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <IconButton icon="back" label="Retour" size={36} iconSize={17} />
                      <View style={{ flex: 1, marginHorizontal: 6 }}>
                        <MarqueeText variant="titleXL" style={[neon, { paddingTop: 5 }]}>
                          {event.title}
                        </MarqueeText>
                      </View>
                      <IconButton icon="edit" label="Modifier" size={36} iconSize={17} />
                    </View>

                    {/* Couverture + infos */}
                    <Glass rounded={radius.xl}>
                      <View style={{ height: 230 }}>
                        <Image
                          source={event.cover}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                        <View
                          style={{
                            position: 'absolute',
                            top: 12,
                            left: 12,
                            flexDirection: 'row',
                            gap: 6,
                          }}
                        >
                          <Pill label={event.type} rose />
                          <Pill
                            label={event.isPrivate ? 'Privé' : 'Public'}
                            icon={event.isPrivate ? 'lock' : 'unlock'}
                          />
                        </View>
                      </View>
                      <View style={{ padding: 16, gap: 10 }}>
                        <InfoRow icon="clock" text={formatLongDate(shownDate)} />
                        <InfoRow icon="pin" text={body.place} />
                        {body.organiser && (
                          <InfoRow icon="user" text={'Organisé par ' + body.organiser} />
                        )}
                        <View
                          style={{
                            marginTop: 4,
                            paddingTop: 12,
                            borderTopWidth: 1,
                            borderTopColor: colors.divider,
                          }}
                        >
                          <AppText variant="body" style={{ lineHeight: 22 }}>
                            {body.text}
                          </AppText>
                        </View>
                      </View>
                    </Glass>

                    <ParticipationButtons status="accepted" onToggle={() => {}} />
                    {countdown && <CountdownCard publication={countdown} />}

                    {/* Les invités */}
                    <Glass
                      rounded={radius.l}
                      style={{
                        padding: 16,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View style={{ gap: 2 }}>
                        <AppText variant="label">Les invités</AppText>
                        <AppText variant="cardTitle" style={{ fontSize: 18, lineHeight: 22 }}>
                          {guests.count} confirmé{guests.count > 1 ? 's' : ''}
                        </AppText>
                      </View>
                      {guests.names.length > 0 && (
                        <AvatarStack
                          size={34}
                          names={guests.names}
                          uris={guests.uris}
                          extra={Math.max(0, guests.count - guests.names.length)}
                        />
                      )}
                    </Glass>

                    {feed.length === 0 ? (
                      <Glass rounded={radius.l} style={{ padding: 16 }}>
                        <AppText variant="small" style={{ color: colors.textSecondary }}>
                          Aucune publication pour l’instant.
                        </AppText>
                      </Glass>
                    ) : (
                      feed.map((publication) => (
                        <PublicationCard
                          key={publication._id}
                          publication={publication}
                          myId="moi"
                          canVote
                        />
                      ))
                    )}
                  </Animated.View>
                </View>

                {/* Bouton fixe en bas, comme sur la page d'un event */}
                <View
                  style={{
                    height: FOOTER_HEIGHT,
                    paddingHorizontal: 16,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: colors.divider,
                    backgroundColor: colors.page,
                  }}
                >
                  <Button label="Messagerie de l’event" icon="message" />
                </View>
              </View>
            </View>
          </Prune>
        </View>
      }
    />
  );
}

// Ligne date / lieu / organisateur : icône dans une case de largeur fixe, comme sur la page d'un event
function InfoRow({ icon, text }: { icon: 'clock' | 'pin' | 'user'; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 22, alignItems: 'center' }}>
        <Icon name={icon} size={18} color={colors.textSecondary} />
      </View>
      <AppText variant="body" style={{ flex: 1, color: colors.textSecondary }}>
        {text}
      </AppText>
    </View>
  );
}
