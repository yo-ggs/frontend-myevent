import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function MyEventScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>MyEventScreen</AppText>
      <Button label="Inviter" onPress={() => navigation.navigate("Invite", { eventId: "e1" })} />
      <Button label="Voir comme un invité" variant="verre" onPress={() => navigation.navigate("EventDetail", { eventId: "e1" })} />
      <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
