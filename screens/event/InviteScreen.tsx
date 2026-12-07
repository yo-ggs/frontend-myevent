import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function InviteScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>InviteScreen</AppText>
      <Button label="Terminé" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
