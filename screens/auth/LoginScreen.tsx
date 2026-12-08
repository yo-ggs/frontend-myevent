import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function LoginScreen() {
  const navigation = useNavigation();

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>
        LoginScreen
      </AppText>
      <Button
        label="Se connecter"
        onPress={() =>
          navigation.reset({ index: 0, routes: [{ name: "Tabs" }] })
        }
      />
      <Button
        label="Créer mon compte"
        variant="verre"
        onPress={() => navigation.navigate("SignUp")}
      />
      <Button
        label="Retour"
        variant="verre"
        onPress={() => navigation.goBack()}
      />
    </Screen>
  );
}
