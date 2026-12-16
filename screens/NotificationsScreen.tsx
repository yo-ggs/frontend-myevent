import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  Explosion,
  Glass,
  Icon,
  IconButton,
  Screen,
} from '../components/ui';
import { colors, radius, space } from '../styles/theme';
import type { UserState } from '../reducers/user';

import { useNotifications } from '../utils/NotificationsProvider';
import CoachMarks, { CoachStep, CoachTarget } from '../components/CoachMarks';
import { request } from '../utils/notifications';
import type { CoorganiserChoice, Notification, Reply } from '../utils/notifications';

const filters = [
  { value: 'new', label: 'Nouvelles notifs' },
  { value: 'seen', label: 'Vues' },
  { value: 'all', label: 'Toutes' },
] as const;

type Filter = (typeof filters)[number]['value'];
// Exportés pour le bandeau qui annonce une nouvelle notif (components/NotificationBanner.tsx)
export const icons = {
  invitation: 'bell',
  joined: 'users',
  reminder: 'clock',
  message: 'message',
  coorganiserRequest: 'shield',
  organiserRequest: 'key',
  organiserRequestAccepted: 'key',
  organiserRequestDeclined: 'key',
} as const;

// « 10/12/2026 à 10:00 »
export const formatDateTime = (iso: string) => {
  const date = new Date(iso);
  return `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

export function notificationTitle(item: Notification) {
  const name = [item.sender?.firstname, item.sender?.lastname].filter(Boolean).join(' ');
  const event = item.event?.title ?? 'un événement';

  switch (item.type) {
    case 'invitation':
      return `${name || 'Quelqu’un'} t’invite à ${event}`;
    case 'joined':
      return `${name || 'Un participant'} a rejoint ${event}`;
    case 'reminder':
      return `Rappel · ${event}`;
    case 'message':
      return `Nouveau message · ${event}`;
    case 'coorganiserRequest':
      return `${name || 'Quelqu’un'} te propose d’être coorganisateur de ${event}`;
    case 'organiserRequest':
      return `${name || 'Quelqu’un'} te propose de devenir organisateur de ${event}${
        item.requestKind === 'leave' ? ` (${name || 'l’organisateur'} quitte l’événement)` : ''
      }`;
    case 'organiserRequestAccepted':
      return `${name || 'Le coorganisateur'} est maintenant organisateur de ${event}`;
    case 'organiserRequestDeclined':
      return `${name || 'Le coorganisateur'} a refusé de devenir organisateur de ${event}`;
  }
}

// Bulles d'aide de la 1re visite des notifications (components/CoachMarks)
const notificationsTips: CoachStep[] = [
  {
    target: 'notifications.filters',
    title: 'Trie tes notifs',
    text: 'Filtre tes notifications.',
  },
  {
    title: 'Réponds ici',
    text: 'Accepte ou refuse les invitations et les demandes de coorganisation. Appuie sur une notif pour ouvrir l’event.',
  },
];

export default function NotificationsScreen() {
  const navigation = useNavigation();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [filter, setFilter] = useState<Filter>('new');
  const { items, loading, error: loadError, refresh, updateItems } = useNotifications();
  const [actionError, setActionError] = useState('');
  const [celebrate, setCelebrate] = useState(false); // explosion de confettis après « Accepter »
  const error = actionError || loadError;
  const pendingAction = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setActionError('');
      void refresh();
    }, [refresh]),
  );

  const unreadCount = items.filter((item) => !item.isRead).length;
  const visibleItems = items.filter(
    (item) => filter === 'all' || (filter === 'seen' ? item.isRead : !item.isRead),
  );

  async function runAction(action: () => Promise<void>) {
    if (pendingAction.current || loading) return;
    pendingAction.current = true;
    setActionError('');
    try {
      await action();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Impossible de terminer la demande.');
    } finally {
      pendingAction.current = false;
    }
  }

  function setReadState(id?: string, isRead = true) {
    return runAction(async () => {
      const path = id
        ? `/notifications/${encodeURIComponent(id)}/${isRead ? 'read' : 'unread'}`
        : '/notifications/read-all';
      const method = id && isRead ? 'PUT' : 'PATCH';
      await request(token, path, { method });
      updateItems((current) =>
        current.map((item) => (!id || item._id === id ? { ...item, isRead } : item)),
      );
    });
  }

  function replyToInvitation(eventId: string, status: Reply) {
    return runAction(async () => {
      const path = `/events/${encodeURIComponent(eventId)}/participation`;
      // Accepter : statut « participe ». Refuser = quitter l'event (on n'en fait plus partie du tout).
      if (status === 'declined') await request(token, path, { method: 'DELETE' });
      else {
        await request(token, path, { method: 'PUT', body: { status } });
        if (status === 'accepted') setCelebrate(true);
      }
      updateItems((current) =>
        current.map((item) =>
          item.type === 'invitation' && item.event?._id === eventId
            ? { ...item, participationStatus: status }
            : item,
        ),
      );
    });
  }

  // Demande de coorganisation : invité + coorganisateur, invité seulement, ou refuser les deux
  // (déjà invité avant la demande : seulement coorganisateur ou refuser)
  function replyToCoorganiserRequest(eventId: string, choice: CoorganiserChoice) {
    return runAction(async () => {
      const data = await request<{
        role: Notification['participantRole'];
        status: Notification['participationStatus'];
      }>(token, `/events/${encodeURIComponent(eventId)}/coorganiser-request`, {
        method: 'PUT',
        body: { choice },
      });
      updateItems((current) =>
        current.map((item) => {
          if (item.event?._id !== eventId) return item;
          if (item.type === 'coorganiserRequest') {
            return { ...item, requestPending: false, participantRole: data.role ?? null };
          }
          // Accepter la demande accepte aussi l'invitation : sa notif n'a plus de boutons
          if (item.type === 'invitation' && data.status) {
            return { ...item, participationStatus: data.status };
          }
          return item;
        }),
      );
    });
  }

  // Demande « devenir organisateur » : accepter ou refuser (PUT /events/:id/organiser-request)
  function replyToOrganiserRequest(notificationId: string, eventId: string, accept: boolean) {
    return runAction(async () => {
      const data = await request<{ role: Notification['participantRole'] }>(
        token,
        `/events/${encodeURIComponent(eventId)}/organiser-request`,
        { method: 'PUT', body: { accept } },
      );
      updateItems((current) =>
        current.map((item) =>
          item._id === notificationId
            ? { ...item, requestPending: false, participantRole: data.role ?? null }
            : item,
        ),
      );
    });
  }

  return (
    <Screen withTabBar gap={space.m}>
      <View style={styles.heading}>
        <AppText variant="titleXL">Notifs</AppText>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setReadState()}>
          <AppText variant="small" style={styles.markAll}>
            Tout marquer vu
          </AppText>
        </Pressable>
      </View>

      {loading && <AppText variant="small">Chargement des notifications…</AppText>}
      {!!error && (
        <AppText style={styles.empty} accessibilityRole="alert">
          {error}
        </AppText>
      )}

      <CoachTarget id="notifications.filters" style={styles.filters}>
        {filters.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            active={filter === value}
            onPress={() => setFilter(value)}
            // Le nombre de nouvelles notifs seulement (rond comme dans la barre d'onglets)
            count={value === 'new' && unreadCount > 0 ? unreadCount : undefined}
          />
        ))}
      </CoachTarget>

      {!loading && !error && visibleItems.length === 0 && (
        <AppText style={styles.empty}>
          {filter === 'new'
            ? 'Aucune nouvelle notification.'
            : 'Aucune notification dans cette liste.'}
        </AppText>
      )}

      {visibleItems.map((item) => {
        const title = notificationTitle(item);
        const eventId = item.event?._id;
        const eventFinished = Date.parse(item.event?.date ?? '') <= Date.now();
        const reply = item.participationStatus;
        const card = (
          <>
            <View style={styles.symbol}>
              <Icon name={icons[item.type]} size={18} />
            </View>

            <View style={styles.message}>
              <Pressable
                disabled={!eventId}
                accessibilityRole={eventId ? 'button' : undefined}
                accessibilityLabel={
                  eventId ? `Ouvrir l’événement : ${item.event?.title}` : undefined
                }
                onPress={
                  eventId ? () => navigation.navigate('EventDetail', { eventId }) : undefined
                }
                style={styles.messageLink}
              >
                <AppText variant="small" style={styles.title}>
                  {title}
                </AppText>
                <AppText variant="micro">
                  {new Date(item.createdAt).toLocaleString('fr-FR')}
                </AppText>
              </Pressable>
              {item.type === 'invitation' && eventId && reply === 'invited' && (
                <View style={styles.actions}>
                  {!eventFinished && (
                    <Button
                      size="S"
                      variant="plein"
                      label="Accepter"
                      onPress={() => replyToInvitation(eventId, 'accepted')}
                    />
                  )}
                  <Button
                    size="S"
                    variant="verre"
                    label="Refuser"
                    onPress={() => replyToInvitation(eventId, 'declined')}
                  />
                </View>
              )}

              {item.type === 'coorganiserRequest' &&
                eventId &&
                item.requestPending &&
                item.statusBeforeRequest === 'invited' && (
                  // La demande remplace l'invitation sans réponse (sa notif a été supprimée)
                  <AppText variant="micro">
                    Tu avais déjà reçu une invitation à cet événement
                    {item.invitedAt ? ` le ${formatDateTime(item.invitedAt)}` : ''}.
                  </AppText>
                )}
              {item.type === 'coorganiserRequest' &&
                eventId &&
                item.requestPending &&
                eventFinished && (
                  <Button
                    size="S"
                    variant="verre"
                    label="Refuser la demande"
                    onPress={() => replyToCoorganiserRequest(eventId, 'decline')}
                  />
                )}
              {item.type === 'coorganiserRequest' &&
                eventId &&
                item.requestPending &&
                !eventFinished && (
                  <View style={styles.actions}>
                    {item.statusBeforeRequest === 'accepted' ? (
                      // Invitation déjà acceptée : la demande ne porte que sur le rôle de coorganisateur
                      <>
                        <Button
                          size="S"
                          variant="plein"
                          label="Coorganisateur"
                          onPress={() => replyToCoorganiserRequest(eventId, 'both')}
                        />
                        <Button
                          size="S"
                          variant="verre"
                          label="Refuser d’être coorganisateur"
                          onPress={() => replyToCoorganiserRequest(eventId, 'decline')}
                        />
                      </>
                    ) : (
                      <>
                        <Button
                          size="S"
                          variant="plein"
                          label="Invité + coorganisateur"
                          onPress={() => replyToCoorganiserRequest(eventId, 'both')}
                        />
                        <Button
                          size="S"
                          variant="verre"
                          label="Invité seulement"
                          onPress={() => replyToCoorganiserRequest(eventId, 'guest')}
                        />
                        <Button
                          size="S"
                          variant="verre"
                          label="Refuser"
                          onPress={() => replyToCoorganiserRequest(eventId, 'decline')}
                        />
                      </>
                    )}
                  </View>
                )}
              {item.type === 'coorganiserRequest' && item.requestPending === false && (
                <AppText variant="small" style={styles.reply} accessibilityLiveRegion="polite">
                  {item.participantRole === 'coorganiser' || item.participantRole === 'organiser'
                    ? 'Tu es coorganisateur'
                    : item.participantRole && item.statusBeforeRequest === 'accepted'
                      ? 'Tu restes invité'
                      : item.participantRole
                        ? 'Tu participes en invité'
                        : 'Demande refusée'}
                </AppText>
              )}

              {item.type === 'organiserRequest' && eventId && item.requestPending && (
                <View style={styles.actions}>
                  <Button
                    size="S"
                    variant="plein"
                    label="Accepter"
                    onPress={() => replyToOrganiserRequest(item._id, eventId, true)}
                  />
                  <Button
                    size="S"
                    variant="verre"
                    label="Refuser"
                    onPress={() => replyToOrganiserRequest(item._id, eventId, false)}
                  />
                </View>
              )}
              {item.type === 'organiserRequest' && item.requestPending === false && (
                <AppText variant="small" style={styles.reply} accessibilityLiveRegion="polite">
                  {item.participantRole === 'organiser' ? 'Tu es organisateur' : 'Demande refusée'}
                </AppText>
              )}

              {/* Refus : choisir un autre coorganisateur, ou en nommer un s'il n'en reste aucun */}
              {item.type === 'organiserRequestDeclined' && eventId && (
                <>
                  <AppText variant="micro">
                    {item.otherCoorganisers
                      ? 'Choisis un autre coorganisateur.'
                      : 'Nomme un autre coorganisateur.'}
                  </AppText>
                  <View style={styles.actions}>
                    <Button
                      size="S"
                      variant="verre"
                      label={
                        item.otherCoorganisers
                          ? 'Choisir un coorganisateur'
                          : 'Nommer un coorganisateur'
                      }
                      onPress={() =>
                        navigation.navigate('Coorganisers', {
                          eventId,
                          title: item.event?.title ?? '',
                          visibility: item.event?.visibility ?? 'private',
                        })
                      }
                    />
                  </View>
                </>
              )}

              {item.type === 'message' && eventId && (
                <View style={styles.actions}>
                  <Button
                    size="S"
                    variant="verre"
                    label="Ouvrir le chat"
                    onPress={() => {
                      if (!item.isRead) void setReadState(item._id);
                      navigation.navigate('Chat', { eventId });
                    }}
                  />
                </View>
              )}
              {(reply === 'accepted' || reply === 'declined') && (
                <AppText variant="small" style={styles.reply} accessibilityLiveRegion="polite">
                  {reply === 'accepted' ? 'Invitation acceptée' : 'Invitation refusée'}
                </AppText>
              )}
            </View>

            {!item.isRead ? (
              <IconButton
                icon="eye"
                size={34}
                label={`Marquer comme vue : ${title}`}
                onPress={() => setReadState(item._id)}
              />
            ) : (
              <Pressable
                style={styles.seen}
                accessibilityRole="button"
                accessibilityLabel={`Marquer comme non lue : ${title}`}
                onPress={() => setReadState(item._id, false)}
              >
                <Icon name="check" size={16} />
              </Pressable>
            )}
          </>
        );

        return !item.isRead ? (
          <Glass key={item._id} rounded={radius.m} style={styles.card}>
            {card}
          </Glass>
        ) : (
          <View key={item._id} style={[styles.card, styles.seenCard]}>
            {card}
          </View>
        );
      })}

      {/* Invitation acceptée : le logo explose par-dessus l'écran, sans fond */}
      <Explosion visible={celebrate} onFinish={() => setCelebrate(false)} />

      {/* 1re visite : bulles d'aide, une fois les notifications chargées */}
      <CoachMarks screen="notifications" steps={notificationsTips} ready={!loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.s,
    paddingTop: 30, // titre à la même hauteur que sur l'Accueil (place de la date au-dessus de « Salut »)
  },
  markAll: { color: '#A81858' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s, padding: space.m },
  seenCard: {
    backgroundColor: colors.subtle,
    borderColor: colors.glassBorder,
    borderWidth: 1,
    borderRadius: radius.m,
  },
  symbol: {
    width: 36,
    height: 36,
    borderRadius: radius.s,
    backgroundColor: colors.roseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: { flex: 1, gap: space.xs },
  messageLink: { gap: space.xs },
  title: { fontFamily: 'BodyMedium' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  reply: { color: '#71214D' },
  seen: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.subtle,
    borderRadius: radius.s,
  },
  empty: { paddingVertical: space.xl, textAlign: 'center', color: colors.textSecondary },
});
