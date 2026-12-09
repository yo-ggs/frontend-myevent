import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Glass, Icon, IconButton, Screen } from '../components/ui';
import { colors, radius, space } from '../styles/theme';
import type { UserState } from '../reducers/user';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const filters = [
  { value: 'new', label: 'Nouvelles notifs' },
  { value: 'seen', label: 'Vues' },
  { value: 'all', label: 'Toutes' },
] as const;

type Filter = (typeof filters)[number]['value'];
type Reply = 'accepted' | 'declined';
type Notification = {
  _id: string;
  type: 'invitation' | 'joined' | 'reminder' | 'message';
  isRead: boolean;
  createdAt: string;
  sender: { firstname?: string; lastname?: string } | null;
  event: { _id: string; title: string; date?: string } | null;
  participationStatus?: 'invited' | Reply | null;
};

const icons = {
  invitation: 'bell',
  joined: 'users',
  reminder: 'clock',
  message: 'message',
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
  }
}

async function request<T>(
  token: string | null,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (!BACKEND_URL?.trim()) throw new Error('Adresse du backend manquante.');
  if (!token) throw new Error('Connecte-toi pour voir tes notifications.');

  const response = await fetch(`${BACKEND_URL.trim().replace(/\/+$/, '')}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result) {
    throw new Error(data?.error ?? `Action impossible (HTTP ${response.status}).`);
  }
  return data;
}

export default function NotificationsScreen() {
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pendingAction = useRef(false);

  const loadNotifications = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const data = await request<{ notifications: Notification[] }>(token, '/notifications', {
          signal,
        });
        if (!signal?.aborted) setItems(data.notifications);
      } catch (error) {
        if (!signal?.aborted) {
          setError(
            error instanceof Error ? error.message : 'Impossible de charger les notifications.',
          );
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token],
  );

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setItems([]);
      void loadNotifications(controller.signal);
      return () => controller.abort();
    }, [loadNotifications]),
  );

  const visibleItems = items.filter(
    (item) => filter === 'all' || (filter === 'seen' ? item.isRead : !item.isRead),
  );

  async function runAction(action: () => Promise<void>) {
    if (pendingAction.current || loading) return;
    pendingAction.current = true;
    setError('');
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Impossible de terminer la demande.');
    } finally {
      pendingAction.current = false;
    }
  }

  function markSeen(id?: string) {
    return runAction(async () => {
      const path = id ? `/notifications/${encodeURIComponent(id)}/read` : '/notifications/read-all';
      await request(token, path, { method: 'PATCH' });
      setItems((current) =>
        current.map((item) => (!id || item._id === id ? { ...item, isRead: true } : item)),
      );
    });
  }

  function replyToInvitation(eventId: string, status: Reply) {
    return runAction(async () => {
      const data = await request<{ participant: { status: Reply } }>(
        token,
        `/events/${encodeURIComponent(eventId)}/participation`,
        { method: 'PUT', body: JSON.stringify({ status }) },
      );
      setItems((current) =>
        current.map((item) =>
          item.type === 'invitation' && item.event?._id === eventId
            ? { ...item, participationStatus: data.participant.status }
            : item,
        ),
      );
    });
  }

  return (
    <Screen withTabBar gap={space.m}>
      <View style={styles.heading}>
        <AppText variant="titleL">Notifs</AppText>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => markSeen()}>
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
              <AppText variant="small" style={styles.title}>
                {title}
              </AppText>
              <AppText variant="micro">{new Date(item.createdAt).toLocaleString('fr-FR')}</AppText>
              {item.type === 'invitation' && eventId && reply === 'invited' && (
                <View style={styles.actions}>
                  <Button
                    size="S"
                    variant="plein"
                    label="Accepter"
                    onPress={() => replyToInvitation(eventId, 'accepted')}
                  />
                  <Button
                    size="S"
                    variant="verre"
                    label="Refuser"
                    onPress={() => replyToInvitation(eventId, 'declined')}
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
              <View style={styles.readAction}>
                <View style={styles.dot} />
                <IconButton
                  icon="eye"
                  size={34}
                  label={`Marquer comme vue : ${title}`}
                  onPress={() => markSeen(item._id)}
                />
              </View>
            ) : (
              <View style={styles.seen} accessibilityLabel="Notification vue" accessible>
                <Icon name="check" size={16} />
              </View>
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
