import { useDispatch } from "react-redux";
import { finishOnboarding } from "../../reducers/app";
import { useNavigation } from "@react-navigation/native";
import { AppText, Button, Screen } from "../../components/ui";

// Écran provisoire : nom de l'écran + boutons pour tester la navigation.
export default function OnBoarding1() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const finish = () => {
    dispatch(finishOnboarding());
    navigation.reset({ index: 0, routes: [{ name: "Explore" }] });
  };

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>OnBoarding1</AppText>
      <Button label="Continuer" onPress={() => navigation.navigate("OnBoarding2")} />
      <Button label="Passer" variant="verre" onPress={() => finish()} />
    </Screen>
  );
}
