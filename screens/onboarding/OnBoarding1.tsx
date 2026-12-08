import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { finishOnboarding } from "../../reducers/app";
import { UserState } from "../../reducers/user";
import OnboardingLayout from "../../components/OnboardingLayout";
import { AppText, Chip, Prune } from "../../components/ui";
import { colors } from "../../styles/theme";

// 02a · Créer et partager
export default function OnBoarding1() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);

  // Passer : on ne reverra plus l'onboarding, on ouvre Explore
  const finish = () => {
    dispatch(finishOnboarding());
    // Connecté (après un signin) : Accueil. Sinon : Explore
    if (token) {
      navigation.reset({ index: 0, routes: [{ name: "TabNavigator", params: { screen: "Home" } }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: "Explore" }] });
    }
  };

  return (
    <OnboardingLayout
      step={0}
      kicker="01 / Créer et partager"
      title="Créez l’événement. Partagez-le."
      text="Privé ou public, créez votre événement et partagez-le en quelques clics. Il ne reste plus qu’à vous retrouver."
      cta="Continuer"
      onNext={() => navigation.navigate("OnBoarding2")}
      onSkip={finish}
      visual={
        <Prune style={{ flex: 1, padding: 18, justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Anniv" active />
            <Chip label="Soirée" />
          </View>
          <AppText variant="titleXL" style={{ color: colors.rose, fontSize: 52, lineHeight: 52 }}>
            {"CRÉE\nTON\nEVENT"}
          </AppText>
        </Prune>
      }
    />
  );
}
