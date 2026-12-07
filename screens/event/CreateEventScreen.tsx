import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function CreateEventScreen() {
  const navigation = useNavigation();

  return (
    <Screen withTabBar style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>CreateEventScreen</AppText>
      <Button label="Créer l’événement" onPress={() => navigation.navigate("MyEvent", { eventId: "e1" })} />
    </Screen>
  );
}
