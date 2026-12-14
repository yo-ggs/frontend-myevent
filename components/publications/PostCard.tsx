import { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { AppText, Avatar, Glass, Icon } from '../ui';
import { Publication } from '../../types/event';
import { timeAgo } from '../../utils/eventFormat';
import { colors, radius } from '../../styles/theme';
import PhotoGallery from './PhotoGallery';
import PhotoViewer from './PhotoViewer';

// Publication de type "post" : texte, photos, lien, likes et commentaires (affichés seulement pour l'instant).
// canPin : organiser / coorganiser → la punaise est visible et permet d'épingler / désépingler le post.
// Bouton « ⋯ » : « Modifier le post » (canEdit : l'auteur) et « Supprimer le post »
// (canDelete : l'auteur ou l'organisateur de l'event).
type Props = {
  publication: Publication;
  canPin?: boolean;
  onTogglePin?: () => void;
  canEdit?: boolean;
  onEdit?: () => void;
  canDelete?: boolean;
  onDelete?: () => void;
};

export default function PostCard({
  publication,
  canPin,
  onTogglePin,
  canEdit,
  onEdit,
  canDelete,
  onDelete,
}: Props) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null); // photo ouverte en plein écran
  const post = publication.post;
  if (!post) return null;
  const author = `${publication.author.firstname} ${publication.author.lastname}`;

  // Menu du bouton « ⋯ » : l'auteur peut modifier et supprimer, l'organisateur seulement supprimer
  const openMenu = () =>
    Alert.alert('Ce post', undefined, [
      ...(canEdit && onEdit ? [{ text: 'Modifier le post', onPress: onEdit }] : []),
      ...(canDelete && onDelete
        ? [{ text: 'Supprimer le post', style: 'destructive' as const, onPress: onDelete }]
        : []),
      { text: 'Annuler', style: 'cancel' as const },
    ]);

  return (
    <Glass rounded={radius.l} style={{ padding: 14, gap: 10 }}>
      {/* Badge visible par tous quand le post est épinglé */}
      {publication.pinned && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Icon name="pushpin" size={12} color={colors.rose} />
          <AppText variant="label" style={{ color: colors.rose }}>
            Épinglé
          </AppText>
        </View>
      )}

      {/* Auteur + date + punaise (gestionnaires) + « ⋯ » (auteur ou organisateur) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={author} uri={publication.author.avatar?.url} size={32} />
        <View style={{ flex: 1 }}>
          <AppText variant="cardTitle" style={{ fontSize: 14 }}>
            {author}
          </AppText>
          <AppText variant="micro">{timeAgo(publication.createdAt)}</AppText>
        </View>
        {canPin && (
          <Pressable
            onPress={onTogglePin}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={publication.pinned ? 'Désépingler le post' : 'Épingler le post'}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: publication.pinned ? colors.rose : colors.white,
              borderWidth: 1,
              borderColor: publication.pinned ? colors.rose : colors.glassBorder,
            }}
          >
            <Icon
              name="pushpin"
              size={15}
              color={publication.pinned ? colors.white : colors.textSecondary}
            />
          </Pressable>
        )}
        {(canEdit || canDelete) && (
          <Pressable
            onPress={openMenu}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Options du post"
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.white,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Icon name="more" size={15} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {!!post.content && <AppText variant="body">{post.content}</AppText>}

      {/* Photos en galerie (1 à 4 cases) ; un appui ouvre la photo en plein écran */}
      {post.media.length > 0 && (
        <>
          <PhotoGallery media={post.media} onOpen={setViewerIndex} />
          <PhotoViewer
            media={post.media}
            index={viewerIndex}
            onClose={() => setViewerIndex(null)}
          />
        </>
      )}

      {/* Lien (cagnotte, billetterie…) */}
      {!!post.url && (
        <AppText
          variant="small"
          style={{ color: colors.rose, textDecorationLine: 'underline' }}
          onPress={() => Linking.openURL(post.url!)}
          accessibilityRole="link"
          numberOfLines={1}
        >
          {post.url}
        </AppText>
      )}

      {/* Likes + commentaires */}
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="heart" size={15} color={colors.textSecondary} />
          <AppText variant="small" style={{ color: colors.textSecondary }}>
            {post.likes.length}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="message" size={15} color={colors.textSecondary} />
          <AppText variant="small" style={{ color: colors.textSecondary }}>
            {post.comments.length}
          </AppText>
        </View>
      </View>
    </Glass>
  );
}
