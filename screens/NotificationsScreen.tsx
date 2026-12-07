import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function NotificationsScreen() {
  const navigation = useNavigation();

  return (
    <Screen withTabBar style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>NotificationsScreen</AppText>
      <Button label="Invitation reçue" variant="verre" onPress={() => navigation.navigate("EventDetail", { eventId: "e1" })} />
      <Button label="Nouveau message" variant="verre" onPress={() => navigation.navigate("Chat", { eventId: "e1" })} />
    </Screen>
  );
}
