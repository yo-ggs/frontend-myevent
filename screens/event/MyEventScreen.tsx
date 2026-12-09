import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { RootStackParams } from "../../types/navigation";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function MyEventScreen() {
  const navigation = useNavigation();
  // eventId reçu de l'écran précédent (ex. après la création d'un event)
  const { params } = useRoute<RouteProp<RootStackParams, "MyEvent">>();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>MyEventScreen</AppText>
      <Button label="Inviter" onPress={() => navigation.navigate("Invite", { eventId: params.eventId })} />
      <Button label="Voir comme un invité" variant="verre" onPress={() => navigation.navigate("EventDetail", { eventId: params.eventId })} />
      <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
