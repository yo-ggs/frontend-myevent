import { Image, Linking, Pressable, ScrollView, View } from "react-native";
import { AppText, Avatar, Glass, Icon } from "../ui";
import { Publication } from "../../types/event";
import { timeAgo } from "../../data/mockEvent";
import { colors, radius } from "../../styles/theme";

// Publication de type "post" : texte, photos, lien, likes et commentaires (affichés seulement pour l'instant).
// canPin : organiser / admin / editor → la punaise est visible et permet d'épingler / désépingler le post.
type Props = { publication: Publication; canPin?: boolean; onTogglePin?: () => void };

export default function PostCard({ publication, canPin, onTogglePin }: Props) {
  const post = publication.post;
  if (!post) return null;
  const author = `${publication.author.firstname} ${publication.author.lastname}`;

  return (
    <Glass rounded={radius.l} style={{ padding: 14, gap: 10 }}>
      {/* Badge visible par tous quand le post est épinglé */}
      {publication.pinned && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <Icon name="pushpin" size={12} color={colors.rose} />
          <AppText variant="label" style={{ color: colors.rose }}>Épinglé</AppText>
        </View>
      )}

      {/* Auteur + date + punaise (gestionnaires uniquement) */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Avatar name={author} size={32} />
        <View style={{ flex: 1 }}>
          <AppText variant="cardTitle" style={{ fontSize: 14 }}>{author}</AppText>
          <AppText variant="micro">{timeAgo(publication.createdAt)}</AppText>
        </View>
        {canPin && (
          <Pressable
            onPress={onTogglePin}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={publication.pinned ? "Désépingler le post" : "Épingler le post"}
            style={{
              width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
              backgroundColor: publication.pinned ? colors.rose : colors.white,
              borderWidth: 1, borderColor: publication.pinned ? colors.rose : colors.glassBorder,
            }}
          >
            <Icon name="pushpin" size={15} color={publication.pinned ? colors.white : colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {!!post.content && <AppText variant="body">{post.content}</AppText>}

      {/* Photos : défilent horizontalement s'il y en a plusieurs */}
      {post.media.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {post.media.map((m) => (
            <Image key={m.publicId} source={{ uri: m.url }} style={{ width: 160, height: 120, borderRadius: radius.s }} />
          ))}
        </ScrollView>
      )}

      {/* Lien (cagnotte, billetterie…) */}
      {!!post.url && (
        <AppText
          variant="small"
          style={{ color: colors.rose, textDecorationLine: "underline" }}
          onPress={() => Linking.openURL(post.url!)}
          accessibilityRole="link"
          numberOfLines={1}
        >
          {post.url}
        </AppText>
      )}

      {/* Likes + commentaires */}
      <View style={{ flexDirection: "row", gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="heart" size={15} color={colors.textSecondary} />
          <AppText variant="small" style={{ color: colors.textSecondary }}>{post.likes.length}</AppText>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="message" size={15} color={colors.textSecondary} />
          <AppText variant="small" style={{ color: colors.textSecondary }}>{post.comments.length}</AppText>
        </View>
      </View>
    </Glass>
  );
}
