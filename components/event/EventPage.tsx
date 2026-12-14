import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  AppText,
  AvatarStack,
  Button,
  Explosion,
  Glass,
  Icon,
  IconButton,
  Prune,
  Screen,
} from '../ui';
import Pill from './Pill';
import ParticipationButtons from './ParticipationButtons';
import PublicationCard from '../publications/PublicationCard';
import CountdownCard from '../publications/CountdownCard';
import { EventDetailResponse, ParticipationStatus, Publication } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { canManage, formatLongDate, formatTitle, typeLabel } from '../../utils/eventFormat';
import { colors, radius } from '../../styles/theme';

// Bouton "Post +", "Sondage +", "Compte à rebours +"
function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ajouter : ${label}`}
      // flexShrink : sur un petit écran, le bouton peut rétrécir au lieu de passer à la ligne
      style={({ pressed }) => ({ flexShrink: 1, opacity: pressed ? 0.8 : 1 })}
    >
      <Glass
        rounded={radius.pill}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: 40,
          paddingLeft: 10,
          paddingRight: 6,
        }}
      >
        <AppText
          variant="small"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ flexShrink: 1, fontSize: 14 }}
        >
          {label}
        </AppText>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            flexShrink: 0,
            backgroundColor: colors.rose,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="plus" size={13} color={colors.white} />
        </View>
      </Glass>
    </Pressable>
  );
}

// 5a · Contenu de l'écran détail d'un event (utilisé par EventDetailScreen)
export default function EventPage() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'EventDetail'>>();
  const eventId = params.eventId;
  const insets = useSafeAreaInsets(); // espace sous le bouton fixe (barre d'accueil de l'iPhone)

  // Utilisateur connecté (Redux) : son token pour le backend, son id pour savoir s'il est l'auteur d'un post
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const myId = useSelector((state: { user: UserState }) => state.user.value.profile?.id);

  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [participationBusy, setParticipationBusy] = useState(false); // envoi en cours (interrupteur / quitter)
  const [celebrate, setCelebrate] = useState(false); // explosion de confettis après « Je participe »

  // Charge l'event (GET /events/:id) et ses publications (GET /events/:id/publications) en même temps
  const load = useCallback(async () => {
    setError(null);
    try {
      const [detailData, feedData] = await Promise.all([
        apiRequest<EventDetailResponse>(`/events/${eventId}`, { token }),
        apiRequest<{ publications: Publication[] }>(`/events/${eventId}/publications`, { token }),
      ]);
      setDetail(detailData);
      setPublications(feedData.publications);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger l’événement.');
    } finally {
      setLoading(false);
    }
  }, [eventId, token]);

  // Recharge à chaque fois que l'écran redevient visible (ex. retour du formulaire de post)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Retour : vers l'écran d'où on vient, ou l'Accueil si on est arrivé par un lien (rien derrière)
  const goBack = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] });

  // Chargement / erreur
  if (loading || !detail) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
        {loading ? (
          <ActivityIndicator color={colors.rose} accessibilityLabel="Chargement de l'événement" />
        ) : (
          <View style={{ gap: 12, alignItems: 'center' }}>
            <AppText variant="body" style={{ textAlign: 'center' }}>
              {error}
            </AppText>
            <Button
              label="Réessayer"
              size="S"
              onPress={() => {
                setLoading(true);
                load();
              }}
            />
            <Button label="Retour" size="S" variant="verre" onPress={goBack} />
          </View>
        )}
      </Screen>
    );
  }

  const { event, myRole, participants, participantsCount } = detail;
  const isManager = canManage(myRole); // organiser, coorganiser → Modifier, Ajouter une publication, épingler
  const canEdit = (p: Publication) => p.author?._id === myId; // seul l'auteur modifie son post
  const canDelete = (p: Publication) => p.author?._id === myId || myRole === 'organiser'; // auteur ou organisateur

  // Compte à rebours : seul le plus récent est affiché, sous la description (pas dans la liste)
  const countdown = publications.find((p) => p.kind === 'countdown'); // le fil arrive déjà trié du plus récent au plus ancien

  // Liste : le post épinglé en premier, puis les autres du plus récent au plus ancien
  const feed = publications
    .filter((p) => p.kind !== 'countdown')
    .sort(
      (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt.localeCompare(a.createdAt),
    );

  // Épingler / désépingler (PUT /publications/:id/pin). L'écran change tout de suite,
  // et revient en arrière si le backend refuse.
  const togglePin = async (publication: Publication) => {
    const pinned = !publication.pinned;
    const previous = publications;
    setPublications((list) =>
      list.map((p) =>
        p._id === publication._id ? { ...p, pinned } : pinned ? { ...p, pinned: false } : p,
      ),
    );
    try {
      await apiRequest(`/publications/${publication._id}/pin`, {
        token,
        method: 'PUT',
        body: { pinned },
      });
    } catch (e) {
      setPublications(previous);
      Alert.alert('Épinglage impossible', e instanceof Error ? e.message : 'Réessaie plus tard.');
    }
  };

  // Supprimer (DELETE /publications/:id), après confirmation : les photos partent aussi de Cloudinary
  // Côté participant (pas l'organisateur) : « Je participe » ↔ « Je ne participe pas » et « Quitter l'événement »
  const myStatus = detail.myStatus;
  const showParticipation = !!myStatus && myRole !== 'organiser';

  // Interrupteur : accepted ↔ declined (PUT /events/:id/participation). Un invité en attente passe à « je participe ».
  // L'écran change tout de suite, puis se recharge (compteur, liste, rôle).
  const toggleParticipation = async () => {
    if (!myStatus) return;
    const status: ParticipationStatus = myStatus === 'accepted' ? 'declined' : 'accepted';
    setDetail({ ...detail, myStatus: status });
    setParticipationBusy(true);
    try {
      await apiRequest(`/events/${event._id}/participation`, {
        token,
        method: 'PUT',
        body: { status },
      });
      if (status === 'accepted') setCelebrate(true);
      await load();
    } catch (e) {
      setDetail({ ...detail, myStatus }); // on remet l'ancien statut
      Alert.alert(
        'Modification impossible',
        e instanceof Error ? e.message : 'Réessaie plus tard.',
      );
    } finally {
      setParticipationBusy(false);
    }
  };

  // Quitter l'événement (DELETE /events/:id/participation), après confirmation : on n'en fait plus partie
  const confirmLeave = () =>
    Alert.alert(
      'Quitter cet événement ?',
      'Tu ne feras plus partie de l’événement et tu ne le verras plus. Il faudra une nouvelle invitation pour revenir.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: async () => {
            setParticipationBusy(true);
            try {
              await apiRequest(`/events/${event._id}/participation`, { token, method: 'DELETE' });
              navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] });
            } catch (e) {
              setParticipationBusy(false);
              Alert.alert(
                'Impossible de quitter',
                e instanceof Error ? e.message : 'Réessaie plus tard.',
              );
            }
          },
        },
      ],
    );

  const confirmDelete = (publication: Publication) =>
    Alert.alert(
      'Supprimer ce post ?',
      'Il sera supprimé avec ses photos. Cette action est définitive.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/publications/${publication._id}`, { token, method: 'DELETE' });
              setPublications((list) => list.filter((p) => p._id !== publication._id));
            } catch (e) {
              Alert.alert(
                'Suppression impossible',
                e instanceof Error ? e.message : 'Réessaie plus tard.',
              );
            }
          },
        },
      ],
    );

  const soon = () => Alert.alert('Bientôt disponible', 'Ce type de publication arrive bientôt.');

  const place =
    event.format === 'virtual'
      ? 'En ligne'
      : [event.location?.address, event.location?.city].filter(Boolean).join(' · ');

  return (
    <Screen
      gap={12}
      // Bouton fixe en bas de l'écran : il reste visible pendant que la page défile
      footer={
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
            backgroundColor: colors.page,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          }}
        >
          <Button
            label="Messagerie de l’event"
            icon="message"
            onPress={() => navigation.navigate('Chat', { eventId: event._id })}
          />
        </View>
      }
    >
      {/* En-tête : retour · titre · modifier (gestionnaires uniquement) → écran 04b */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton icon="back" label="Retour" onPress={goBack} />
        {/* Titre : 16 caractères par ligne, 2 lignes maximum */}
        <AppText
          variant="titleM"
          numberOfLines={2}
          style={{ flex: 1, textAlign: 'center', color: colors.rose }}
        >
          {formatTitle(event.title)}
        </AppText>
        {isManager ? (
          <IconButton
            icon="edit"
            label="Modifier l'event"
            onPress={() => navigation.navigate('MyEvent', { eventId: event._id })}
          />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>

      {/* Carte principale : couverture + infos */}
      <Glass rounded={radius.xl}>
        <View style={{ height: 230 }}>
          {event.coverImage?.url ? (
            <Image
              source={{ uri: event.coverImage.url }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="cover"
            />
          ) : (
            // Pas de couverture : fond prune du UI kit
            <Prune rounded={0} style={{ flex: 1 }} />
          )}
          {/* Type + Privé / Public, côte à côte en haut à gauche de la photo (comme sur 04b) */}
          <View
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Pill label={typeLabel(event.type)} rose />
            <Pill
              label={event.visibility === 'private' ? 'Privé' : 'Public'}
              icon={event.visibility === 'private' ? 'lock' : 'globe'}
            />
          </View>
        </View>

        <View style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="clock" size={18} />
            <AppText variant="body">{formatLongDate(event.date)}</AppText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={event.format === 'virtual' ? 'link' : 'pin'} size={18} />
            <AppText variant="body" style={{ flex: 1 }}>
              {place}
            </AppText>
          </View>
          {!!event.description && (
            <AppText variant="cardTitle" style={{ lineHeight: 22 }}>
              {event.description}
            </AppText>
          )}
        </View>
      </Glass>

      {/* Je participe / Je ne participe pas + Quitter : participants uniquement (pas l'organisateur) */}
      {showParticipation && (
        <ParticipationButtons
          status={myStatus}
          onToggle={toggleParticipation}
          onLeave={confirmLeave}
          busy={participationBusy}
        />
      )}

      {/* Compte à rebours (le plus récent), entre la description et « Les invités » */}
      {countdown && <CountdownCard publication={countdown} />}

      {/* Les invités : le backend renvoie null si la liste est masquée pour cet utilisateur.
          Le compteur ne compte que les participations confirmées. Un appui ouvre la liste par statut. */}
      {participants && (
        <Pressable
          onPress={() =>
            navigation.navigate('Guests', {
              eventId: event._id,
              title: event.title,
              visibility: event.visibility,
            })
          }
          accessibilityRole="button"
          accessibilityLabel="Voir la liste des invités"
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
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
                {participantsCount} confirmé{participantsCount > 1 ? 's' : ''}
              </AppText>
            </View>
            <AvatarStack
              size={34}
              names={participants.slice(0, 4).map((p) => `${p.user.firstname} ${p.user.lastname}`)}
              uris={participants.slice(0, 4).map((p) => p.user.avatar?.url)}
              extra={Math.max(0, participantsCount - 4)}
            />
          </Glass>
        </Pressable>
      )}

      {/* Publications de l'event (posts et sondages) : l'épinglé d'abord, puis de la plus récente à la plus ancienne.
          La page défile s'il y en a plusieurs. */}
      {feed.length === 0 ? (
        <Glass rounded={radius.l} style={{ padding: 16 }}>
          <AppText variant="small" style={{ color: colors.textSecondary }}>
            Aucune publication pour l’instant.
          </AppText>
        </Glass>
      ) : (
        feed.map((p) => (
          <PublicationCard
            key={p._id}
            publication={p}
            canPin={isManager}
            onTogglePin={() => togglePin(p)}
            canEdit={canEdit(p)}
            onEdit={() =>
              navigation.navigate('CreatePost', {
                eventId: event._id,
                eventTitle: event.title,
                publication: p,
              })
            }
            canDelete={canDelete(p)}
            onDelete={() => confirmDelete(p)}
          />
        ))
      )}

      {/* Ajouter une publication : gestionnaires uniquement. Seul "Post" est branché.
          Toujours sur une seule ligne, même sur les petits écrans. */}
      {isManager && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <AddButton
            label="Post"
            onPress={() =>
              navigation.navigate('CreatePost', { eventId: event._id, eventTitle: event.title })
            }
          />
          <AddButton label="Sondage" onPress={soon} />
          <AddButton label="Compte à rebours" onPress={soon} />
        </View>
      )}

      {/* « Je participe » : le logo explose par-dessus l'écran, sans fond */}
      <Explosion visible={celebrate} onFinish={() => setCelebrate(false)} />
    </Screen>
  );
}
