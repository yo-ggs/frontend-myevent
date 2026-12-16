import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  AppText,
  AvatarStack,
  Button,
  ExpandableText,
  Explosion,
  Glass,
  Icon,
  IconButton,
  MarqueeText,
  Prune,
  Screen,
} from '../ui';
import Pill from './Pill';
import ParticipationButtons from './ParticipationButtons';
import PublicationCard from '../publications/PublicationCard';
import CountdownCard from '../publications/CountdownCard';
import CreateCountdownModal from '../publications/CreateCountdownModal';
import CreatePollModal from '../publications/CreatePollModal';
import CreatePostModal from '../publications/CreatePostModal';
import CoachMarks, { CoachStep, CoachTarget } from '../CoachMarks';
import { EventDetailResponse, ParticipationStatus, Publication } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { canManage, formatLongDate, typeLabel } from '../../utils/eventFormat';
import { colors, neon, radius } from '../../styles/theme';

// Bulles d'aide de la 1re visite d'une page d'event (components/CoachMarks).
// Les invités et les gestionnaires (organisateur, coorganisateur) n'ont pas les mêmes boutons.
const chatTip: CoachStep = {
  target: 'event.chat',
  title: 'Discute',
  text: 'La messagerie de l’event, pour parler avec tous les invités.',
};
const guestTips: CoachStep[] = [
  {
    target: 'event.participation',
    title: 'Réponds',
    text: 'Indique si tu participes : l’organisateur est prévenu.',
  },
  {
    target: 'event.guests',
    title: 'Qui vient ?',
    text: 'Appuie pour voir la liste des invités.',
  },
  {
    title: 'Publications',
    text: 'L’organisateur publie ici des posts, des sondages et des comptes à rebours. Vote, like et commente !',
  },
  chatTip,
];
const managerTips: CoachStep[] = [
  {
    target: 'event.edit',
    title: 'Modifie ton event',
    text: 'Change les infos, invite des proches et ajoute des coorganisateurs.',
  },
  {
    target: 'event.publish',
    title: 'Publie',
    text: 'Un post, un sondage ou un compte à rebours pour tes invités.',
  },
  chatTip,
];

// Bouton "Post +", "Sondage +", "Compte à rebours +"
function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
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
          variant='small'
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
          <Icon name='plus' size={13} color={colors.white} />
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
  const [showCountdownForm, setShowCountdownForm] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false); // fenêtre « Nouveau sondage »
  // Fenêtre « Nouveau post » (publication = post à modifier), null = fermée
  const [postForm, setPostForm] = useState<{ publication?: Publication } | null>(null);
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
            <AppText variant='body' style={{ textAlign: 'center' }}>
              {error}
            </AppText>
            <Button
              label='Réessayer'
              size='S'
              onPress={() => {
                setLoading(true);
                load();
              }}
            />
            <Button label='Retour' size='S' variant='verre' onPress={goBack} />
          </View>
        )}
      </Screen>
    );
  }

  const { event, myRole, participants, participantsCount } = detail;
  const isFinished = detail.isFinished || Date.parse(event.date) <= Date.now();
  // Event terminé : icônes de la description en gris (sinon couleur par défaut, avec le rose)
  // Date, lieu, organisateur : gris secondaire, pour laisser le titre et la description ressortir
  const infoColor = isFinished ? colors.textMuted : colors.textSecondary;
  // … avec la partie remplie en rose (bicolore), sauf pour un event terminé (tout gris)
  const infoDuotone = isFinished ? undefined : colors.rose;
  const isManager = canManage(myRole); // organiser, coorganiser → Modifier, Ajouter une publication, épingler
  const canEdit = (p: Publication) => p.author?._id === myId; // seul l'auteur modifie son post
  const canDelete = (p: Publication) => p.author?._id === myId || myRole === 'organiser'; // auteur ou organisateur
  const isParticipating = detail.myStatus === 'accepted'; // liste des invités et messagerie

  const addPublication = (publication: Publication) => {
    setPublications((list) => [publication, ...list]);
  };

  // Voter à un sondage (PUT /publications/:id/vote). L'écran change tout de suite (mes votes
  // remplacés par les options choisies), puis prend la réponse du backend ; revient en arrière en cas d'erreur.
  const votePoll = async (publication: Publication, optionIds: string[]) => {
    if (!publication.poll || !myId) return;
    const previous = publications;
    const optimistic: Publication = {
      ...publication,
      poll: {
        ...publication.poll,
        options: publication.poll.options.map((o) => ({
          ...o,
          votes: [
            ...o.votes.filter((id) => id !== myId),
            ...(optionIds.includes(o._id) ? [myId] : []),
          ],
        })),
      },
    };
    setPublications((list) => list.map((p) => (p._id === publication._id ? optimistic : p)));
    try {
      const data = await apiRequest<{ publication: Publication }>(
        `/publications/${publication._id}/vote`,
        { token, method: 'PUT', body: { optionIds } },
      );
      setPublications((list) =>
        list.map((p) => (p._id === publication._id ? data.publication : p)),
      );
    } catch (e) {
      setPublications(previous);
      Alert.alert('Vote impossible', e instanceof Error ? e.message : 'Réessaie plus tard.');
    }
  };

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
  // « Je participe » ↔ « Je ne participe pas » : invités seulement (pas l'organisateur ni les coorganisateurs).
  // « Quitter l'événement » : invités seulement, pour un event privé (pas l'organisateur ni les coorganisateurs).
  const myStatus = detail.myStatus;
  const showToggle = !isFinished && !!myStatus && !isManager;
  const canLeave = !!myStatus && event.visibility === 'private' && !isManager;
  // Event public dont je ne fais pas encore partie : « Je ne participe pas », un appui me fait rejoindre
  const canJoin = !isFinished && !myStatus && event.visibility === 'public';

  // Rejoindre un event public (POST /events/:id/join) : je deviens invité, participation confirmée
  const joinEvent = async () => {
    setParticipationBusy(true);
    try {
      await apiRequest(`/events/${event._id}/join`, { token, method: 'POST' });
      setCelebrate(true);
      await load();
    } catch (e) {
      Alert.alert(
        'Participation impossible',
        e instanceof Error ? e.message : 'Réessaie plus tard.',
      );
    } finally {
      setParticipationBusy(false);
    }
  };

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
      publication.kind === 'poll'
        ? 'Supprimer ce sondage ?'
        : publication.kind === 'countdown'
          ? 'Supprimer ce compte à rebours ?'
          : 'Supprimer ce post ?',
      publication.kind === 'poll'
        ? 'Il sera supprimé avec ses votes. Cette action est définitive.'
        : publication.kind === 'countdown'
          ? 'Cette action est définitive.'
          : 'Il sera supprimé avec ses photos. Cette action est définitive.',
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

  const place =
    event.format === 'virtual'
      ? 'En ligne'
      : event.location?.address
        ? [event.location.address, event.location.city].filter(Boolean).join(' · ')
        : (event.place ?? '');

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
          {/* Pas encore participant : messagerie fermée, avec l'explication au-dessus */}
          {!isParticipating && (
            <AppText
              variant='small'
              style={{ textAlign: 'center', color: colors.textSecondary, marginBottom: 8 }}
            >
              Participe à l’événement pour voir les messages.
            </AppText>
          )}
          <CoachTarget id='event.chat'>
            <Button
              label='Messagerie de l’event'
              icon='message'
              disabled={!isParticipating}
              onPress={() => navigation.navigate('Chat', { eventId: event._id })}
            />
          </CoachTarget>
        </View>
      }
    >
      {/* En-tête : retour · titre · modifier (gestionnaires uniquement) → écran 04b.
          Le titre s'étend jusqu'au milieu des boutons (marge négative) et passe derrière eux :
          boutons au-dessus (zIndex) avec un fond opaque, sinon le texte se verrait à travers le verre */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton
          icon='back'
          label='Retour'
          size={36}
          iconSize={17}
          style={headerButton}
          onPress={goBack}
        />
        {/* Titre : une ligne, il défile s'il est trop long.
            Doto place ses lettres en haut de la ligne : paddingTop les redescend au milieu des boutons */}
        <View style={{ flex: 1, marginHorizontal: -18 }}>
          {/* inset : 18 px cachés sous chaque bouton + 8 px d'espace. Un titre plus large que
              ce qui reste visible défile, au lieu de commencer sous le bouton retour */}
          <MarqueeText
            variant='titleXL'
            inset={26}
            style={[
              // Event terminé : titre gris, sans halo néon
              isFinished ? { color: colors.textMuted } : neon,
              { paddingTop: 5 },
            ]}
          >
            {event.title}
          </MarqueeText>
        </View>
        {isManager ? (
          // zIndex : le bouton reste au-dessus du titre qui défile
          <CoachTarget id='event.edit' style={{ zIndex: 1 }}>
            <IconButton
              icon='edit'
              size={36}
              iconSize={17}
              label="Modifier l'event"
              style={headerButton}
              onPress={() => navigation.navigate('MyEvent', { eventId: event._id })}
            />
          </CoachTarget>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      {isFinished && (
        // Fond prune plein (prune du thème) + texte blanc : bien lisible
        <View
          style={{
            backgroundColor: colors.prune,
            borderRadius: radius.l,
            padding: 14,
            alignItems: 'center',
          }}
        >
          <AppText variant='label' accessibilityRole='header' style={{ color: colors.onPrune }}>
            EVENT TERMINÉ
          </AppText>
        </View>
      )}

      {/* Carte principale : couverture + infos */}
      <Glass rounded={radius.xl}>
        <View style={{ height: 230 }}>
          {event.coverImage?.url ? (
            <Image
              source={{ uri: event.coverImage.url }}
              style={{ width: '100%', height: '100%' }}
              resizeMode='cover'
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
              icon={event.visibility === 'private' ? 'lock' : 'unlock'}
            />
          </View>
          {/* Event terminé : photo et pastilles en noir et blanc. Un calque gris en mode
              « saturation » posé par-dessus retire les couleurs
              (le filtre grayscale ne marche pas sur iOS) */}
          {isFinished && (
            <View
              testID='cover-grayscale'
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: '#808080',
                mixBlendMode: 'saturation',
              }}
            />
          )}
        </View>

        <View style={{ padding: 16, gap: 10 }}>
          <View style={infoRow}>
            <View style={infoIcon}>
              <Icon name='clock' size={18} color={infoColor} duotoneColor={infoDuotone} />
            </View>
            <AppText variant='body' style={infoText}>
              {formatLongDate(event.date)}
            </AppText>
          </View>
          <View style={infoRow}>
            <View style={infoIcon}>
              <Icon
                name={event.format === 'virtual' ? 'link' : 'pin'}
                size={18}
                color={infoColor}
                duotoneColor={infoDuotone}
              />
            </View>
            <AppText variant='body' style={[infoText, { flex: 1 }]}>
              {place}
            </AppText>
          </View>
          {/* Organisateur : sous l'adresse, icône et texte alignés sur les lignes du dessus */}
          {!!event.organiser && (
            <View style={infoRow}>
              <View style={infoIcon}>
                <Icon name='user' size={18} color={infoColor} duotoneColor={infoDuotone} />
              </View>
              <AppText variant='body' style={[infoText, { flex: 1 }]}>
                {/* Si c'est moi l'organisateur : « Organisé par moi » au lieu de mon nom */}
                Organisé par{' '}
                {event.organiser._id === myId
                  ? 'moi'
                  : `${event.organiser.firstname} ${event.organiser.lastname}`}
              </AppText>
            </View>
          )}
          {/* Description : un paragraphe, séparé des infos par un trait fin.
              Longue : repliée sur 4 lignes, « Voir plus » pour tout lire */}
          {!!event.description && (
            <View style={descriptionBlock}>
              <ExpandableText variant='body' style={{ lineHeight: 22 }}>
                {event.description}
              </ExpandableText>
            </View>
          )}
        </View>
      </Glass>

      {/* Je participe / Je ne participe pas, Quitter (event privé) : invités seulement */}
      {myStatus && (showToggle || canLeave) && (
        <CoachTarget id='event.participation'>
          <ParticipationButtons
            status={myStatus}
            onToggle={showToggle ? toggleParticipation : undefined}
            onLeave={canLeave ? confirmLeave : undefined}
            busy={participationBusy}
          />
        </CoachTarget>
      )}
      {/* Event public sans participation : « Je ne participe pas », un appui rejoint l'event */}
      {canJoin && (
        <CoachTarget id='event.participation'>
          <ParticipationButtons status='declined' onToggle={joinEvent} busy={participationBusy} />
        </CoachTarget>
      )}

      {/* Compte à rebours (le plus récent), entre la description et « Les invités ». Masqué une fois l’event terminé */}
      {countdown && !isFinished && (
        <CountdownCard
          publication={countdown}
          onDelete={canDelete(countdown) ? () => confirmDelete(countdown) : undefined}
        />
      )}

      {/* Les invités : le backend renvoie null si la liste est masquée pour cet utilisateur.
          Le compteur ne compte que les participations confirmées. Un appui ouvre la liste par statut. */}
      {participants && (
        <CoachTarget id='event.guests'>
          <Pressable
            onPress={() =>
              navigation.navigate('Guests', {
                eventId: event._id,
                title: event.title,
                visibility: event.visibility,
              })
            }
            accessibilityRole='button'
            accessibilityLabel={isFinished ? 'Voir les participants' : 'Voir la liste des invités'}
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
                <AppText variant='label'>{isFinished ? 'Ils ont participé' : 'Les invités'}</AppText>
                <AppText variant='cardTitle' style={{ fontSize: 18, lineHeight: 22 }}>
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
        </CoachTarget>
      )}
      {/* Liste visible pour les participants, mais je ne participe pas encore : compteur + explication */}
      {!participants && event.showGuestList && !isParticipating && (
        <Glass rounded={radius.l} style={{ padding: 16, gap: 2 }}>
          <AppText variant='label'>Les invités</AppText>
          <AppText variant='cardTitle' style={{ fontSize: 18, lineHeight: 22 }}>
            {participantsCount} confirmé{participantsCount > 1 ? 's' : ''}
          </AppText>
          <AppText variant='small' style={{ color: colors.textSecondary, marginTop: 4 }}>
            Participe à l’événement pour voir la liste des invités.
          </AppText>
        </Glass>
      )}

      {/* Publications de l'event (posts et sondages) : l'épinglé d'abord, puis de la plus récente à la plus ancienne.
          La page défile s'il y en a plusieurs. */}
      {feed.length === 0 ? (
        <Glass rounded={radius.l} style={{ padding: 16 }}>
          <AppText variant='small' style={{ color: colors.textSecondary }}>
            Aucune publication pour l’instant.
          </AppText>
        </Glass>
      ) : (
        feed.map((p) => (
          <PublicationCard
            key={p._id}
            publication={p}
            myId={myId}
            canVote={isParticipating && !!myRole}
            onVote={(optionIds) => votePoll(p, optionIds)}
            canModerate={isManager}
            canPin={isManager}
            onTogglePin={() => togglePin(p)}
            canEdit={canEdit(p)}
            onEdit={() => setPostForm({ publication: p })}
            canDelete={canDelete(p)}
            onDelete={() => confirmDelete(p)}
          />
        ))
      )}

      {/* Ajouter une publication : gestionnaires uniquement.
          Toujours sur une seule ligne, même sur les petits écrans. */}
      {isManager && (
        <CoachTarget id='event.publish'>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <AddButton label='Post' onPress={() => setPostForm({})} />
            <AddButton label='Sondage' onPress={() => setShowPollForm(true)} />
            <AddButton label='Compte à rebours' onPress={() => setShowCountdownForm(true)} />
          </View>
        </CoachTarget>
      )}

      {postForm && (
        <CreatePostModal
          eventId={event._id}
          token={token}
          publication={postForm.publication}
          onClose={() => setPostForm(null)}
          onSaved={() => {
            setPostForm(null);
            load(); // affiche le nouveau post (ou le post modifié)
          }}
        />
      )}

      {isManager && showCountdownForm && (
        <CreateCountdownModal
          eventId={event._id}
          eventDate={event.date}
          token={token}
          onClose={() => setShowCountdownForm(false)}
          onPublished={(publication) => {
            addPublication(publication);
            setShowCountdownForm(false);
          }}
        />
      )}

      {isManager && showPollForm && (
        <CreatePollModal
          eventId={event._id}
          token={token}
          onClose={() => setShowPollForm(false)}
          onPublished={(publication) => {
            addPublication(publication);
            setShowPollForm(false);
          }}
        />
      )}

      {/* « Je participe » : le logo explose par-dessus l'écran, sans fond */}
      <Explosion visible={celebrate} onFinish={() => setCelebrate(false)} />

      {/* 1re visite : bulles d'aide, différentes pour les invités et les gestionnaires */}
      <CoachMarks
        key={isManager ? 'manager' : 'guest'}
        screen={isManager ? 'event.manager' : 'event.guest'}
        steps={isManager ? managerTips : guestTips}
      />
    </Screen>
  );
}

const infoText = { color: colors.textSecondary };

// Lignes date / lieu / organisateur : icône dans une case de largeur fixe
// (les icônes n'ont pas toutes la même largeur) → icônes et textes alignés
const infoRow = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
const infoIcon = { width: 22, alignItems: 'center' } as const;
// La description sous les infos : un trait fin au-dessus, et un peu d'air autour
const descriptionBlock = {
  marginTop: 4,
  paddingTop: 12,
  borderTopWidth: 1,
  borderTopColor: colors.divider,
} as const;
// Boutons de l'en-tête : au-dessus du titre qui défile, fond opaque sous le verre
const headerButton = { zIndex: 1, backgroundColor: colors.page, borderRadius: radius.m } as const;
