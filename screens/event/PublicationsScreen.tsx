import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Header, Screen } from "../../components/ui";
import PublicationCard from "../../components/publications/PublicationCard";
import { canManage, getMyRole, mockEvent, mockPublications } from "../../data/mockEvent";

// Fil des publications de l'event : posts, sondages et comptes à rebours, du plus récent au plus ancien
export default function PublicationsScreen() {
  const navigation = useNavigation();

  // TODO backend : GET /events/:eventId/publications (route.params.eventId)
  const publications = mockPublications;

  return (
    <Screen gap={12}>
      <Header title="Publications" subtitle={mockEvent.title} />

      {canManage(getMyRole(mockEvent._id)) && (
        <Button label="Nouveau post" icon="plus" variant="verre" onPress={() => navigation.navigate("CreatePost", { eventId: mockEvent._id })} />
      )}

      {publications.length === 0 ? (
        <View style={{ paddingVertical: 40 }}>
          <AppText variant="body" style={{ textAlign: "center" }}>Aucune publication pour l’instant.</AppText>
        </View>
      ) : (
        publications.map((p) => <PublicationCard key={p._id} publication={p} />)
      )}
    </Screen>
  );
}
