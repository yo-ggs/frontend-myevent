import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function HomeScreen() {
  const navigation = useNavigation();

  return (
    <Screen withTabBar style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>HomeScreen</AppText>
      <Button label="Rechercher un event" variant="verre" onPress={() => navigation.navigate("TabNavigator", { screen: "ExploreTab" })} />
      <Button label="Créer nouvel event" onPress={() => navigation.navigate("TabNavigator", { screen: "Create" })} />
      <Button label="Mon prochain event" variant="plein" onPress={() => navigation.navigate("EventDetail", { eventId: "e1" })} />
    </Screen>
  );
}
