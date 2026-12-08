import { Image, Linking, ScrollView, View } from "react-native";
import { AppText, Avatar, Glass, Icon } from "../ui";
import { Publication } from "../../types/event";
import { timeAgo } from "../../data/mockEvent";
import { colors, radius } from "../../styles/theme";

// Publication de type "post" : texte, photos, lien, likes et commentaires (affichés seulement pour l'instant)
export default function PostCard({ publication }: { publication: Publication }) {
  const post = publication.post;
  if (!post) return null;
  const author = `${publication.author.firstname} ${publication.author.lastname}`;

  return (
    <Glass rounded={radius.l} style={{ padding: 14, gap: 10 }}>
      {/* Auteur + date */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Avatar name={author} size={32} />
        <View>
          <AppText variant="cardTitle" style={{ fontSize: 14 }}>{author}</AppText>
          <AppText variant="micro">{timeAgo(publication.createdAt)}</AppText>
        </View>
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
