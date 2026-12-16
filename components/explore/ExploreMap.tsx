import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';

import { AppText, DateBadge, Icon } from '../ui';
import EventCardCover from '../ui/EventCardCover';
import type { UserState } from '../../reducers/user';
import { colors, radius, space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';
import { momentOfDay, typeLabel } from '../../utils/eventFormat';
import {
  DateRange,
  exploreParams,
  formatDateRange,
  formatExploreDistance,
  isPastExploreEvent,
} from '../../utils/explore';
import type { ExploreCity, ExploreEvent, ExploreOrigin } from '../../utils/explore';

// Sans ville ni position : toute la France
const FRANCE: Region = { latitude: 46.6, longitude: 2.4, latitudeDelta: 9, longitudeDelta: 9 };
// Autour d'une ville ou de l'utilisateur : quelques kilomètres
const ZOOM = { latitudeDelta: 0.08, longitudeDelta: 0.08 };
// Hauteur de la barre d'onglets (components/TabBar.tsx) + marge au-dessus
const TAB_BAR_HEIGHT = 64;
const PIN = 44;

// Cornet et confettis de l'app, sans le carré de fond : copie recadrée et réduite en 96 × 96 px
// de assets/android-icon-foreground.png (fond transparent), suffisante pour un affichage en 26 px
const APP_ICON = require('../../assets/images/marker-icon.png');

// Dessin d'un marqueur (goutte) : rose clair, prune si sélectionné, cornet de l'app.
// Exporté : l'onboarding montre les mêmes gouttes (OnBoarding2).
export function PinDrop({ selected, onLoad }: { selected: boolean; onLoad?: () => void }) {
  return (
    <View style={styles.pinBox}>
      <View style={[styles.pin, { backgroundColor: selected ? colors.prune : colors.roseLight }]}>
        <Image source={APP_ICON} onLoad={onLoad} style={styles.pinImage} testID='pin-icon' />
      </View>
    </View>
  );
}

// Marqueur d'un event : goutte (pointe en bas) rose clair, prune si sélectionnée, bord blanc, cornet de l'app.
// Un carré à 3 coins arrondis, tourné de 45° ; l'image est tournée dans l'autre sens pour rester droite.
function EventMarker({
  event,
  selected,
  onPress,
}: {
  event: ExploreEvent;
  selected: boolean;
  onPress: () => void;
}) {
  // Android : une image n'apparaît dans un marqueur figé que si elle est déjà chargée.
  // Le marqueur suit donc ses changements jusqu'au chargement de l'image, puis il est figé.
  const [imageLoaded, setImageLoaded] = useState(false);
  const [longitude, latitude] = event.location!.coordinates!;
  return (
    <Marker
      testID={`marker-${event._id}`}
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 1 }} // la pointe de la goutte sur l'adresse
      tracksViewChanges={!imageLoaded}
      accessibilityLabel={`Événement : ${event.title}`}
      onPress={onPress}
    >
      <PinDrop selected={selected} onLoad={() => setImageLoaded(true)} />
    </Marker>
  );
}

// Position de l'utilisateur : pilule rose « ➤ Moi » au-dessus d'un petit point rose (la position exacte)
export function MyPosition() {
  return (
    <View style={styles.meBox}>
      <View style={styles.meLabel}>
        <Icon name='myLocation' size={12} color={colors.white} />
        <AppText variant='micro' style={styles.meText}>
          Moi
        </AppText>
      </View>
      <View style={styles.meDot} />
    </View>
  );
}

type Props = {
  query?: string;
  types?: string[];
  cities?: ExploreCity[];
  dates?: DateRange[];
  withTabBar?: boolean; // dans l'onglet Explorer : la fiche se pose au-dessus de la barre d'onglets
  onBack: () => void; // chevron « < » : retour à la liste
  onOpenEvent: (eventId: string) => void; // appui sur la fiche de l'event
};

// Carte Explorer : les events publics et les events privés de l'utilisateur, avec les critères
// de la liste (type, ville, date). Centrée sur la ville choisie, sinon sur la position de l'utilisateur.
export default function ExploreMap({
  query = '',
  types = [],
  cities = [],
  dates = [],
  withTabBar,
  onBack,
  onOpenEvent,
}: Props) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const token = useSelector((state: { user: UserState }) => state.user.value.token);

  const [deviceLocation, setDeviceLocation] = useState<ExploreOrigin | null>(null);
  // Une seule ville : la carte est centrée sur elle. Plusieurs (ou aucune) : sur la position de l'utilisateur.
  const city = cities.length === 1 ? cities[0] : null;
  const cityCode = city?.code ?? null; // dépendance stable de la demande de position
  const [locationChecked, setLocationChecked] = useState(!!city); // ville choisie : pas besoin de la position
  const [events, setEvents] = useState<ExploreEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Ville choisie, sinon position de l'utilisateur (tri par distance et centre de la carte)
  const origin: ExploreOrigin | null = city ?? deviceLocation;
  // dépendances stables pour la recherche (un nouveau tableau ne relance pas la recherche
  // si son contenu n'a pas changé)
  const typesKey = types.join('|');
  const citiesKey = cities.map((chosen) => chosen.code).join('|');
  const dateKey = dates.map(({ from, to }) => from.toISOString() + '/' + to.toISOString()).join('|');

  // Pas de ville : on demande la position de l'utilisateur (refusée → toute la France, sans distances)
  useEffect(() => {
    if (city) return;
    let cancelled = false;
    (async () => {
      try {
        const { granted } = await Location.requestForegroundPermissionsAsync();
        if (!granted) return;
        // Dernière position connue : immédiate
        const last = await Location.getLastKnownPositionAsync();
        if (last) {
          const { latitude, longitude } = last.coords;
          if (!cancelled) setDeviceLocation({ latitude, longitude });
          return;
        }
        // Tout premier accord : le téléphone n'a encore aucune position et le premier relevé GPS
        // peut être très long. La carte s'ouvre sans l'attendre (sur la France),
        // puis se centre sur l'utilisateur quand la position arrive.
        if (!cancelled) setLocationChecked(true);
        const { coords } = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!cancelled) {
          const { latitude, longitude } = coords;
          setDeviceLocation({ latitude, longitude });
          mapRef.current?.animateToRegion({ latitude, longitude, ...ZOOM });
        }
      } catch {
        // position indisponible : la carte montre toute la France
      } finally {
        if (!cancelled) setLocationChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cityCode]);

  // Même recherche que la liste (GET /events/explore), une fois la position connue
  useEffect(() => {
    if (!locationChecked) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    apiRequest<{ events: ExploreEvent[] }>(
      '/events/explore?' +
        exploreParams({ query, types, cities, dates, origin }),
      { token },
    )
      .then((data) => {
        if (!cancelled) setEvents(data.events);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Recherche indisponible.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locationChecked, query, typesKey, citiesKey, dateKey, origin, token]);

  const now = Date.now();
  const onMap = events.filter(
    (event) => !isPastExploreEvent(event, now) && event.location?.coordinates?.length === 2,
  );
  const selected = onMap.find((event) => event._id === selectedId) ?? null;

  // « Lyon · Concert · 19/12/2026 », ou la consigne de la maquette sans critère
  const summary =
    [
      cities.map((chosen) => chosen.name).join(', '),
      types.map(typeLabel).join(', '),
      dates.map(formatDateRange).join(', '),
      query.trim() ? `« ${query.trim()} »` : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'Lieux · Type · Date';

  const region: Region = origin ? { ...origin, ...ZOOM } : FRANCE;
  // Bas de l'écran : au-dessus de la barre d'onglets, ou de la barre d'accueil de l'iPhone
  const bottom = withTabBar
    ? Math.max(insets.bottom, 12) + TAB_BAR_HEIGHT + space.m
    : insets.bottom + space.m;

  return (
    <View style={styles.screen}>
      {locationChecked ? (
        <MapView
          ref={mapRef}
          testID='explore-map'
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          toolbarEnabled={false}
          // Un appui sur la carte (pas sur un marqueur) ferme la fiche de l'event
          onPress={(e) => {
            if (e.nativeEvent?.action !== 'marker-press') setSelectedId(null);
          }}
        >
          {deviceLocation && (
            <Marker
              testID='my-position'
              coordinate={deviceLocation}
              anchor={{ x: 0.5, y: 1 }} // le point (en bas) sur la position
              tracksViewChanges={false}
              accessibilityLabel='Ma position'
            >
              <MyPosition />
            </Marker>
          )}
          {onMap.map((event) => {
            const isSelected = event._id === selectedId;
            return (
              <EventMarker
                // key avec l'état : le marqueur est redessiné quand il change de couleur
                key={`${event._id}-${isSelected}`}
                event={event}
                selected={isSelected}
                onPress={() => setSelectedId(event._id)}
              />
            );
          })}
        </MapView>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator color={colors.rose} accessibilityLabel='Recherche de ta position' />
        </View>
      )}

      {/* Barre du haut : chevron (retour à la liste) + critères de recherche */}
      <View style={[styles.dark, styles.topBar, { top: insets.top + space.s }]}>
        <Pressable
          onPress={onBack}
          accessibilityRole='button'
          accessibilityLabel='Retour à la liste'
          hitSlop={10}
          style={styles.back}
        >
          <Icon name='back' size={18} color={colors.white} />
        </Pressable>
        <AppText variant='small' numberOfLines={1} style={styles.summary}>
          {summary}
        </AppText>
      </View>

      {/* Bas de l'écran : la fiche de l'event choisi, ou un message */}
      <View style={[styles.bottom, { bottom }]}>
        {selected ? (
          // Toute la fiche est cliquable : elle ouvre la page de l'event
          <Pressable
            accessibilityRole='button'
            accessibilityLabel={`Voir l’événement : ${selected.title}`}
            onPress={() => onOpenEvent(selected._id)}
            style={({ pressed }) => [styles.dark, styles.card, { opacity: pressed ? 0.85 : 1 }]}
          >
            {/* Photo de l'event en fond, assombrie (comme dans la liste, mais en foncé) */}
            <EventCardCover url={selected.coverImage?.url} dark />
            {selected.date && <DateBadge date={selected.date} variant='prune' />}
            <View style={styles.details}>
              <AppText variant='cardTitle' numberOfLines={1} style={styles.cardTitle}>
                {selected.title}
              </AppText>
              <AppText variant='micro' numberOfLines={1} style={styles.cardInfo}>
                {[
                  selected.date ? momentOfDay(selected.date) : '',
                  selected.distanceMeters != null
                    ? formatExploreDistance(selected.distanceMeters)
                    : '',
                  selected.participantsCount != null
                    ? selected.participantsCount +
                      (selected.participantsCount === 1 ? ' participant' : ' participants')
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
            </View>
          </Pressable>
        ) : loading ? null : error ? (
          <View style={[styles.dark, styles.message]}>
            <AppText variant='small' accessibilityRole='alert' style={styles.messageText}>
              {error}
            </AppText>
          </View>
        ) : onMap.length === 0 ? (
          <View style={[styles.dark, styles.message]}>
            <AppText variant='small' style={styles.messageText}>
              Aucun événement avec une adresse à afficher.
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Fond sombre (prune très foncé, légèrement transparent) : texte lisible sur la carte.
// Exporté : l'onboarding a la même barre et la même fiche (OnBoarding2).
export const darkPanel = {
  backgroundColor: 'rgba(28, 16, 34, 0.9)', // colors.solid (#1C1022) à 90 %
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.15)',
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dark: darkPanel,
  topBar: {
    position: 'absolute',
    left: space.l,
    right: space.l,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.l,
    borderRadius: radius.pill,
  },
  back: { paddingRight: 4 },
  summary: { flex: 1, color: colors.white },
  bottom: { position: 'absolute', left: space.l, right: space.l },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: 12,
    borderRadius: radius.l,
    overflow: 'hidden', // la photo de fond suit les coins arrondis
  },
  cardTitle: { color: colors.white },
  cardInfo: { color: colors.onPruneSecondary },
  details: { flex: 1, gap: 2 },
  message: { padding: 14, borderRadius: radius.l },
  messageText: { color: colors.white },
  // Goutte : la place de la pointe tournée est réservée en dessous (PIN * 0.2)
  pinBox: { width: PIN + 8, height: PIN * 1.25 + 4, alignItems: 'center' },
  pin: {
    width: PIN,
    height: PIN,
    marginTop: 2,
    borderTopLeftRadius: PIN / 2,
    borderTopRightRadius: PIN / 2,
    borderBottomLeftRadius: PIN / 2,
    borderBottomRightRadius: 0,
    borderWidth: 3,
    borderColor: colors.white,
    transform: [{ rotate: '45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.solid,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  pinImage: { width: 26, height: 26, transform: [{ rotate: '-45deg' }] },
  meBox: { alignItems: 'center', gap: 3 },
  meLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.rose,
    borderWidth: 2,
    borderColor: colors.white,
  },
  meText: { color: colors.white },
  meDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.rose,
    borderWidth: 2,
    borderColor: colors.white,
  },
});
