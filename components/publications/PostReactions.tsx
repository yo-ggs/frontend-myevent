import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, TextInput, View } from 'react-native';
import { useSelector } from 'react-redux';
import { AppText, Avatar, Glass, Icon } from '../ui';
import { Comment } from '../../types/event';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { timeAgo } from '../../utils/eventFormat';
import { colors, fonts, radius } from '../../styles/theme';

const COMMENT_MAX = 500; // même limite que le backend

type Props = {
  publicationId: string;
  likes: string[];
  comments: Comment[];
  myId?: string;
  canReact?: boolean; // participant qui a accepté l'invitation : aimer et commenter
  canModerate?: boolean; // organisateur / coorganisateur : supprimer tous les commentaires
};

// Bas d'un post : cœur (j'aime / je n'aime plus) et bulle qui déplie les commentaires.
// Commentaires du plus ancien au plus récent, cœur par commentaire, poubelle sur les miens
// (et sur tous pour l'organisateur et les coorganisateurs), champ « Ajouter un commentaire… ».
// L'écran change tout de suite, puis prend la réponse du backend ; revient en arrière en cas d'erreur.
export default function PostReactions({
  publicationId,
  likes: initialLikes,
  comments: initialComments,
  myId,
  canReact,
  canModerate,
}: Props) {
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [likes, setLikes] = useState(initialLikes);
  const [comments, setComments] = useState(initialComments);
  const [open, setOpen] = useState(false); // commentaires dépliés
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  // Le fil a été rechargé (retour sur l'écran) : on repart des données du backend
  useEffect(() => setLikes(initialLikes), [initialLikes]);
  useEffect(() => setComments(initialComments), [initialComments]);

  const liked = !!myId && likes.includes(myId);
  const base = `/publications/${publicationId}`;
  const fail = (title: string, e: unknown) =>
    Alert.alert(title, e instanceof Error ? e.message : 'Réessaie plus tard.');

  // J'aime / je n'aime plus le post
  const toggleLike = async () => {
    if (!myId) return;
    const previous = likes;
    setLikes(liked ? likes.filter((id) => id !== myId) : [...likes, myId]);
    try {
      const data = await apiRequest<{ likes: string[] }>(`${base}/like`, { token, method: 'POST' });
      setLikes(data.likes);
    } catch (e) {
      setLikes(previous);
      fail('Like impossible', e);
    }
  };

  // J'aime / je n'aime plus un commentaire
  const toggleCommentLike = async (comment: Comment) => {
    if (!myId) return;
    const previous = comments;
    const mine = comment.likes.includes(myId);
    const withLikes = (list: Comment[], next: string[]) =>
      list.map((c) => (c._id === comment._id ? { ...c, likes: next } : c));
    setComments(
      withLikes(
        comments,
        mine ? comment.likes.filter((id) => id !== myId) : [...comment.likes, myId],
      ),
    );
    try {
      const data = await apiRequest<{ likes: string[] }>(`${base}/comments/${comment._id}/like`, {
        token,
        method: 'POST',
      });
      setComments((list) => withLikes(list, data.likes));
    } catch (e) {
      setComments(previous);
      fail('Like impossible', e);
    }
  };

  // Envoyer mon commentaire (POST /publications/:id/comments)
  const send = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const data = await apiRequest<{ comment: Comment }>(`${base}/comments`, {
        token,
        method: 'POST',
        body: { content },
      });
      setComments((list) => [...list, data.comment]);
      setDraft('');
    } catch (e) {
      fail('Commentaire impossible', e);
    } finally {
      setSending(false);
    }
  };

  // Supprimer un commentaire, après confirmation
  const confirmDelete = (comment: Comment) =>
    Alert.alert('Supprimer ce commentaire ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`${base}/comments/${comment._id}`, { token, method: 'DELETE' });
            setComments((list) => list.filter((c) => c._id !== comment._id));
          } catch (e) {
            fail('Suppression impossible', e);
          }
        },
      },
    ]);

  return (
    <View style={{ gap: 10 }}>
      {/* Cœur + bulle */}
      <View
        style={{
          flexDirection: 'row',
          gap: 18,
          paddingBottom: open ? 8 : 0,
          borderBottomWidth: open ? 1 : 0,
          borderBottomColor: colors.divider,
        }}
      >
        <Pressable
          onPress={toggleLike}
          disabled={!canReact}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ selected: liked, disabled: !canReact }}
          accessibilityLabel={`${liked ? 'Je n’aime plus' : 'J’aime'} · ${likes.length} j’aime`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Icon
            name={liked ? 'heartFull' : 'heart'}
            size={17}
            color={liked ? colors.rose : colors.textSecondary}
          />
          <AppText variant="small" style={{ color: liked ? colors.rose : colors.textSecondary }}>
            {likes.length}
          </AppText>
        </Pressable>
        <Pressable
          onPress={() => setOpen(!open)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${open ? 'Masquer' : 'Voir'} les commentaires · ${comments.length}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Icon name="message" size={17} color={open ? colors.text : colors.textSecondary} />
          <AppText variant="small" style={{ color: open ? colors.text : colors.textSecondary }}>
            {comments.length}
          </AppText>
        </Pressable>
      </View>

      {open && (
        <View style={{ gap: 12 }}>
          {comments.map((c) => {
            const mine = !!myId && c.author._id === myId;
            const name = mine ? 'Moi' : `${c.author.firstname} ${c.author.lastname}`;
            const commentLiked = !!myId && c.likes.includes(myId);
            return (
              <View key={c._id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <Avatar
                  name={`${c.author.firstname} ${c.author.lastname}`}
                  uri={c.author.avatar?.url}
                  size={26}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="small">
                    <AppText variant="small" style={{ fontFamily: fonts.bodyMedium }}>
                      {name}
                    </AppText>
                    <AppText variant="micro"> · {timeAgo(c.createdAt)}</AppText>
                  </AppText>
                  <AppText variant="small">{c.content}</AppText>
                </View>
                <Pressable
                  onPress={() => toggleCommentLike(c)}
                  disabled={!canReact}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: commentLiked, disabled: !canReact }}
                  accessibilityLabel={`${commentLiked ? 'Je n’aime plus' : 'J’aime'} le commentaire de ${name} · ${c.likes.length}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                >
                  <Icon
                    name={commentLiked ? 'heartFull' : 'heart'}
                    size={13}
                    color={commentLiked ? colors.rose : colors.textSecondary}
                  />
                  <AppText
                    variant="micro"
                    style={{ color: commentLiked ? colors.rose : colors.textSecondary }}
                  >
                    {c.likes.length}
                  </AppText>
                </Pressable>
                {(mine || canModerate) && (
                  <Pressable
                    onPress={() => confirmDelete(c)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Supprimer le commentaire de ${name}`}
                  >
                    <Icon name="trash" size={14} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            );
          })}

          {comments.length === 0 && (
            <AppText variant="small" style={{ color: colors.textMuted }}>
              Aucun commentaire pour l’instant.
            </AppText>
          )}

          {canReact ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Glass
                rounded={radius.pill}
                style={{ flex: 1, height: 40, justifyContent: 'center' }}
              >
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Ajouter un commentaire…"
                  placeholderTextColor={colors.textMuted}
                  maxLength={COMMENT_MAX}
                  accessibilityLabel="Ajouter un commentaire"
                  style={{
                    paddingHorizontal: 14,
                    fontFamily: fonts.body,
                    fontSize: 14,
                    color: colors.text,
                  }}
                />
              </Glass>
              <Pressable
                onPress={send}
                disabled={sending || !draft.trim()}
                accessibilityRole="button"
                accessibilityLabel="Envoyer le commentaire"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.rose,
                  opacity: draft.trim() ? 1 : 0.5,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.onRose} />
                ) : (
                  <Icon name="send" size={15} color={colors.onRose} />
                )}
              </Pressable>
            </View>
          ) : (
            <AppText variant="micro">Participe à l’event pour aimer et commenter.</AppText>
          )}
        </View>
      )}
    </View>
  );
}
