import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function EventDetailScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>EventDetailScreen</AppText>
      <Button label="Messagerie de l’event" variant="plein" onPress={() => navigation.navigate("Chat", { eventId: "e1" })} />
      <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
