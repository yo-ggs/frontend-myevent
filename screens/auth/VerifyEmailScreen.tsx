import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function VerifyEmailScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>VerifyEmailScreen</AppText>
      <Button label="Valider" onPress={() => navigation.reset({ index: 0, routes: [{ name: "Tabs" }] })} />
      <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
