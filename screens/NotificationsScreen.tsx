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
import { request } from '../utils/notifications';
import type { CoorganiserChoice, Notification, Reply } from '../utils/notifications';

const filters = [
  { value: 'new', label: 'Nouvelles notifs' },
  { value: 'seen', label: 'Vues' },
  { value: 'all', label: 'Toutes' },
] as const;

type Filter = (typeof filters)[number]['value'];
const icons = {
  invitation: 'bell',
  joined: 'users',
  reminder: 'clock',
  message: 'message',
  coorganiserRequest: 'shield',
} as const;

function notificationTitle(item: Notification) {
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
  }
}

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
        await request(token, path, { method: 'PUT', body: JSON.stringify({ status }) });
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
  function replyToCoorganiserRequest(eventId: string, choice: CoorganiserChoice) {
    return runAction(async () => {
      const data = await request<{ role: Notification['participantRole'] }>(
        token,
        `/events/${encodeURIComponent(eventId)}/coorganiser-request`,
        { method: 'PUT', body: JSON.stringify({ choice }) },
      );
      updateItems((current) =>
        current.map((item) =>
          item.type === 'coorganiserRequest' && item.event?._id === eventId
            ? { ...item, requestPending: false, participantRole: data.role ?? null }
            : item,
        ),
      );
    });
  }

  return (
    <Screen withTabBar gap={space.m}>
      <View style={styles.heading}>
        <AppText variant='titleL'>Notifs</AppText>
        <Pressable accessibilityRole='button' hitSlop={8} onPress={() => setReadState()}>
          <AppText variant='small' style={styles.markAll}>
            Tout marquer vu
          </AppText>
        </Pressable>
      </View>

      {loading && <AppText variant='small'>Chargement des notifications…</AppText>}
      {!!error && (
        <AppText style={styles.empty} accessibilityRole='alert'>
          {error}
        </AppText>
      )}

      <View style={styles.filters}>
        {filters.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            active={filter === value}
            onPress={() => setFilter(value)}
          />
        ))}
      </View>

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
                <AppText variant='small' style={styles.title}>
                  {title}
                </AppText>
                <AppText variant='micro'>
                  {new Date(item.createdAt).toLocaleString('fr-FR')}
                </AppText>
              </Pressable>
              {item.type === 'invitation' && eventId && reply === 'invited' && (
                <View style={styles.actions}>
                  <Button
                    size='S'
                    variant='plein'
                    label='Accepter'
                    onPress={() => replyToInvitation(eventId, 'accepted')}
                  />
                  <Button
                    size='S'
                    variant='verre'
                    label='Refuser'
                    onPress={() => replyToInvitation(eventId, 'declined')}
                  />
                </View>
              )}

              {item.type === 'coorganiserRequest' && eventId && item.requestPending && (
                <View style={styles.actions}>
                  <Button
                    size='S'
                    variant='plein'
                    label='Invité + coorganisateur'
                    onPress={() => replyToCoorganiserRequest(eventId, 'both')}
                  />
                  <Button
                    size='S'
                    variant='verre'
                    label='Invité seulement'
                    onPress={() => replyToCoorganiserRequest(eventId, 'guest')}
                  />
                  <Button
                    size='S'
                    variant='verre'
                    label='Refuser'
                    onPress={() => replyToCoorganiserRequest(eventId, 'decline')}
                  />
                </View>
              )}
              {item.type === 'coorganiserRequest' && item.requestPending === false && (
                <AppText variant='small' style={styles.reply} accessibilityLiveRegion='polite'>
                  {item.participantRole === 'coorganiser' || item.participantRole === 'organiser'
                    ? 'Tu es coorganisateur'
                    : item.participantRole
                      ? 'Tu participes en invité'
                      : 'Demande refusée'}
                </AppText>
              )}

              {item.type === 'message' && eventId && (
                <View style={styles.actions}>
                  <Button
                    size='S'
                    variant='verre'
                    label='Ouvrir le chat'
                    onPress={() => navigation.navigate('Chat', { eventId })}
                  />
                </View>
              )}
              {(reply === 'accepted' || reply === 'declined') && (
                <AppText variant='small' style={styles.reply} accessibilityLiveRegion='polite'>
                  {reply === 'accepted' ? 'Invitation acceptée' : 'Invitation refusée'}
                </AppText>
              )}
            </View>

            {!item.isRead ? (
              <View style={styles.readAction}>
                <View style={styles.dot} />
                <IconButton
                  icon='eye'
                  size={34}
                  label={`Marquer comme vue : ${title}`}
                  onPress={() => setReadState(item._id)}
                />
              </View>
            ) : (
              <Pressable
                style={styles.seen}
                accessibilityRole='button'
                accessibilityLabel={`Marquer comme non lue : ${title}`}
                onPress={() => setReadState(item._id, false)}
              >
                <Icon name='check' size={16} />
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
  readAction: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  dot: { backgroundColor: colors.rose, width: 7, height: 7, borderRadius: 4, marginTop: space.xs },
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
