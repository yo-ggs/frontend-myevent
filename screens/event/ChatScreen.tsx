import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Image, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { FlatListProps } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';

import { AppText, Avatar, Button, Field, Glass, Icon, IconButton, Screen } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PhotoViewer from '../../components/publications/PhotoViewer';
import CoachMarks, { CoachStep, CoachTarget } from '../../components/CoachMarks';
import type { UserState } from '../../reducers/user';
import { colors, radius, space } from '../../styles/theme';
import type { EventDetailResponse, Media, UserLite } from '../../types/event';
import type { RootStackParams } from '../../types/navigation';
import { apiRequest } from '../../utils/api';
import { uploadPhoto } from '../../utils/uploadPhoto';

export type ChatMessage = {
  _id: string;
  sender: UserLite | null;
  content?: string;
  attachment?: Media | null;
  createdAt: string;
  readBy?: string[];
};

type ViewabilityCallback = NonNullable<FlatListProps<ChatMessage>['onViewableItemsChanged']>;
type MessagePage = { messages: ChatMessage[]; nextCursor: string | null };
const REFRESH_MS = 5000;
const READ_BATCH_SIZE = 30;
const messageTimeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map(current.map((message) => [message._id, message]));
  for (const message of incoming) byId.set(message._id, message);
  return [...byId.values()].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b._id.localeCompare(a._id),
  );
}

// Exporté : l'onboarding montre une conversation avec les mêmes bulles (OnBoarding3)
export function MessageBubble({ message, mine, onOpenPhoto }: {
  message: ChatMessage;
  mine: boolean;
  onOpenPhoto: (photo: Media) => void;
}) {
  const name = [message.sender?.firstname, message.sender?.lastname].filter(Boolean).join(' ');
  const photo = message.attachment;
  const timestamp = Date.parse(message.createdAt);
  return (
    <View style={[styles.messageRow, mine && styles.ownRow]}>
      {!mine && <Avatar name={name || '?'} uri={message.sender?.avatar?.url} size={30} />}
      <View style={[styles.messageColumn, mine && styles.ownColumn]}>
        <Glass rounded={radius.m} style={[styles.bubble, mine && styles.ownBubble]}>
          {!mine && <AppText variant="micro">{name || 'Utilisateur supprimé'}</AppText>}
          {!!photo?.url && (
            <Pressable accessibilityRole="button" accessibilityLabel="Agrandir la photo"
              onPress={() => onOpenPhoto(photo)}>
              <Image source={{ uri: photo.url }} style={styles.photo} resizeMode="cover" />
            </Pressable>
          )}
          {!!message.content && (
            <AppText variant="small" style={mine && styles.ownText}>{message.content}</AppText>
          )}
        </Glass>
        {Number.isFinite(timestamp) && (
          <AppText variant="micro" style={styles.messageTime}>{messageTimeFormat.format(timestamp)}</AppText>
        )}
      </View>
    </View>
  );
}

// Bulle d'aide de la 1re visite de la messagerie (components/CoachMarks)
const chatTips: CoachStep[] = [
  {
    target: 'chat.composer',
    title: 'Écris à tout le monde',
    text: 'Ton message est vu par tous les invités. Le + ajoute une photo.',
  },
];

export default function ChatScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'Chat'>>();
  const { token, profile } = useSelector((state: { user: UserState }) => state.user.value);
  if (!token) {
    return (
      <Screen>
        <AppText variant="titleL">Messagerie</AppText>
        <AppText>Connecte-toi pour accéder à la conversation.</AppText>
        <Button label="Se connecter" onPress={() => navigation.navigate('Login')} />
        <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }
  return (
    <Conversation key={params.eventId + ':' + (profile?.id ?? token)}
      eventId={params.eventId} token={token} userId={profile?.id} />
  );
}

function Conversation({ eventId, token, userId }: { eventId: string; token: string; userId?: string }) {
  const navigation = useNavigation();
  const eventPath = '/events/' + encodeURIComponent(eventId);
  const path = eventPath + '/messages';

  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [content, setContent] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [viewedPhoto, setViewedPhoto] = useState<Media | null>(null);
  const [sending, setSending] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const list = useRef<FlatList<ChatMessage>>(null);
  const loadedMessages = useRef<ChatMessage[]>([]);
  const initialized = useRef(false);
  const paging = useRef(false);
  const sendingRef = useRef(false);
  const uploadedPhoto = useRef<{ uri: string; media: Media } | null>(null);
  const jumpToLatest = useRef(false);
  const visibleMessages = useRef<ChatMessage[]>([]);
  const acknowledged = useRef(new Set<string>());
  const marking = useRef(false);

  const addMessages = useCallback((incoming: ChatMessage[]) => {
    loadedMessages.current = mergeMessages(loadedMessages.current, incoming);
    setMessages(loadedMessages.current);
  }, []);

  const markVisible = useCallback(async () => {
    if (!userId || marking.current) return;
    marking.current = true;
    try {
      const ids = visibleMessages.current
        .filter((message) => message.sender?._id !== userId && !message.readBy?.includes(userId)
          && !acknowledged.current.has(message._id))
        .map((message) => message._id);

      for (let offset = 0; offset < ids.length; offset += READ_BATCH_SIZE) {
        const batch = ids.slice(offset, offset + READ_BATCH_SIZE);
        await apiRequest(path + '/read', { token, method: 'PUT', body: { messageIds: batch } });
        for (const id of batch) acknowledged.current.add(id);
      }
    } catch {
      // Le prochain rafraîchissement réessaie si le message est encore visible.
    } finally {
      marking.current = false;
    }
  }, [path, token, userId]);

  const markVisibleRef = useRef(markVisible);
  markVisibleRef.current = markVisible;
  const handleViewable = useCallback<ViewabilityCallback>(({ viewableItems }) => {
    visibleMessages.current = viewableItems.filter(({ isViewable }) => isViewable).map(({ item }) => item);
    void markVisibleRef.current();
  }, []);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    let refreshing = false;

    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const newest = await apiRequest<MessagePage>(path, { token });
        if (cancelled) return;

        if (!initialized.current || loadedMessages.current.length === 0) {
          initialized.current = true;
          setOlderCursor(newest.nextCursor);
          addMessages(newest.messages);
        } else {
          const known = new Set(loadedMessages.current.map(({ _id }) => _id));
          const incoming = [...newest.messages];
          let page = newest;

          while (known.size > 0 && page.nextCursor && !page.messages.some(({ _id }) => known.has(_id))) {
            page = await apiRequest<MessagePage>(
              path + '?before=' + encodeURIComponent(page.nextCursor), { token },
            );
            if (cancelled) return;
            incoming.push(...page.messages);
          }
          addMessages(incoming);
        }

        setLoadError('');
        void markVisible();
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Messagerie indisponible.');
      } finally {
        refreshing = false;
        if (!cancelled) setLoading(false);
      }
    };

    void apiRequest<EventDetailResponse>(eventPath, { token })
      .then((data) => { if (!cancelled) setDetail(data); })
      .catch(() => {});
    void refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, REFRESH_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });

    return () => {
      cancelled = true;
      visibleMessages.current = [];
      clearInterval(timer);
      subscription.remove();
    };
  }, [addMessages, eventPath, markVisible, path, token]));

  async function loadOlder() {
    if (!olderCursor || paging.current) return;
    paging.current = true;
    setLoadingOlder(true);
    setActionError('');
    try {
      const page = await apiRequest<MessagePage>(
        path + '?before=' + encodeURIComponent(olderCursor), { token },
      );
      addMessages(page.messages);
      setOlderCursor(page.nextCursor);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Impossible de charger les anciens messages.');
    } finally {
      paging.current = false;
      setLoadingOlder(false);
    }
  }

  async function choosePhoto() {
    if (sendingRef.current) return;
    setActionError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled) {
        uploadedPhoto.current = null;
        setPhoto(result.assets[0]);
      }
    } catch {
      setActionError('Impossible d’ouvrir la galerie.');
    }
  }

  async function send() {
    const text = content.trim();
    if (sendingRef.current || (!text && !photo)) return;

    sendingRef.current = true;
    setSending(true);
    setActionError('');
    try {
      if (photo && uploadedPhoto.current?.uri !== photo.uri) {
        uploadedPhoto.current = { uri: photo.uri, media: await uploadPhoto(photo.uri, 'messages', token) };
      }
      const { message } = await apiRequest<{ message: ChatMessage }>(path, {
        token,
        method: 'POST',
        body: { content: text, attachment: photo ? uploadedPhoto.current?.media : undefined },
      });
      jumpToLatest.current = !loadedMessages.current.some(({ _id }) => _id === message._id);
      addMessages([message]);
      list.current?.scrollToOffset({ offset: 0, animated: true });
      setContent('');
      setPhoto(null);
      uploadedPhoto.current = null;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Impossible d’envoyer le message.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const title = detail?.event.title ?? 'Messagerie';
  return (
    <Screen
      scroll={false}
      avoidAndroidKeyboard
      // Pas de barre d'onglets dans une conversation (flèche retour). Clavier fermé : la zone de
      // saisie reste au-dessus de la barre d'accueil de l'iPhone.
      style={{ paddingBottom: keyboardVisible ? space.s : Math.max(insets.bottom, space.s) }}
      gap={space.s}
    >
      <View style={styles.header}>
        <IconButton icon="back" label="Retour" onPress={() => navigation.goBack()} />
        <Avatar name={title} uri={detail?.event.coverImage?.url} color="prune" size={38} />
        <View style={styles.headerText}>
          <AppText variant="cardTitle" numberOfLines={1}>{title}</AppText>
          {detail && <AppText variant="micro">{detail.participantsCount} membres</AppText>}
        </View>
      </View>

      <FlatList
        ref={list}
        style={styles.list}
        contentContainerStyle={styles.messages}
        inverted
        data={messages}
        keyExtractor={(message) => message._id}
        renderItem={({ item, index }) => {
          const date = new Date(item.createdAt);
          const older = messages[index + 1];
          const newDay = !older || date.toDateString() !== new Date(older.createdAt).toDateString();
          const day = date.toDateString() === new Date().toDateString()
            ? 'Aujourd’hui'
            : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
          return (
            <View>
              {newDay && <AppText variant="micro" style={styles.day}>{day}</AppText>}
              <MessageBubble
                message={item}
                mine={!!userId && item.sender?._id === userId}
                onOpenPhoto={(photo) => {
                  Keyboard.dismiss();
                  setViewedPhoto(photo);
                }}
              />
            </View>
          );
        }}
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }}
        onContentSizeChange={() => {
          if (jumpToLatest.current) {
            jumpToLatest.current = false;
            list.current?.scrollToOffset({ offset: 0, animated: true });
          }
        }}
        keyboardShouldPersistTaps="handled"
        onViewableItemsChanged={handleViewable}
        viewabilityConfig={viewabilityConfig}
        onEndReached={loadOlder}
        onEndReachedThreshold={0.25}
        ListEmptyComponent={
          <View style={styles.empty}>
            <AppText variant="small">{loading ? 'Chargement des messages…' : loadError ? '' : 'Aucun message pour le moment.'}</AppText>
          </View>
        }
        ListFooterComponent={olderCursor ? (
          <Button size="S" label="Charger les anciens messages" variant="verre"
            loading={loadingOlder} onPress={loadOlder} />
        ) : undefined}
      />

      {!!loadError && <AppText accessibilityRole="alert" variant="small">{loadError}</AppText>}
      {!!actionError && <AppText accessibilityRole="alert" variant="small">{actionError}</AppText>}
      {photo && (
        <View style={styles.preview}>
          <Image source={{ uri: photo.uri }} style={styles.thumbnail} resizeMode="cover"
            accessibilityLabel="Photo sélectionnée" />
          <IconButton icon="x" size={32} label="Retirer la photo"
            onPress={sending ? undefined : () => { setPhoto(null); uploadedPhoto.current = null; }} />
        </View>
      )}

      {viewedPhoto && (
        <PhotoViewer media={[viewedPhoto]} index={0} onClose={() => setViewedPhoto(null)} />
      )}

      <CoachTarget id="chat.composer" style={styles.composer}>
        <IconButton icon="plus" size={40} label="Ajouter une photo" onPress={sending ? undefined : choosePhoto} />
        <Field accessibilityLabel="Écrire un message" placeholder="Écrire un message…"
          value={content} onChangeText={setContent} maxLength={2000}
          editable={!sending} containerStyle={styles.input} />
        <Pressable
          style={[styles.send, (sending || (!content.trim() && !photo)) && styles.sendDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
          disabled={sending || (!content.trim() && !photo)}
          onPress={send}
        >
          <Icon name="send" size={18} color={colors.onSolid} />
        </Pressable>
      </CoachTarget>

      {/* 1re visite : bulle d'aide */}
      <CoachMarks screen="chat" steps={chatTips} />
    </Screen>
  );
}

const viewabilityConfig = { itemVisiblePercentThreshold: 60, minimumViewTime: 300 };
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingBottom: space.s, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerText: { flex: 1, minWidth: 0 },
  list: { flex: 1 },
  messages: { gap: space.s, paddingVertical: space.s },
  day: { textAlign: 'center', marginBottom: space.s, color: colors.textSecondary },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  ownRow: { justifyContent: 'flex-end' },
  messageColumn: { maxWidth: '83%', alignItems: 'flex-start', gap: 2 },
  ownColumn: { alignItems: 'flex-end' },
  messageTime: { color: colors.textSecondary, paddingHorizontal: space.xs },
  bubble: { paddingHorizontal: space.m, paddingVertical: space.s, gap: space.xs },
  ownBubble: { backgroundColor: colors.rose, borderColor: colors.rose },
  ownText: { color: colors.onRose },
  photo: { width: 184, maxWidth: '100%', aspectRatio: 1.4, borderRadius: radius.s },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  input: { flex: 1, minWidth: 0 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.solid },
  sendDisabled: { opacity: 0.5 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  thumbnail: { width: 66, height: 54, borderRadius: radius.s },
  empty: { alignItems: 'center', padding: space.m },
});

// Exportés : l'onboarding reprend l'en-tête et la zone de saisie (OnBoarding3)
export { styles as chatStyles };
