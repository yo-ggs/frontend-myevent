import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import { finishOnboarding } from "../../reducers/app";
import { UserState } from "../../reducers/user";
import OnboardingLayout from "../../components/OnboardingLayout";
import { AppText, Prune } from "../../components/ui";
import { colors, radius } from "../../styles/theme";

// Mini-conversation d'exemple (mine = message envoyé par l'utilisateur, en rose à droite)
const MESSAGES = [
  { id: 1, text: "Quelqu’un ramène les enceintes ?", mine: false },
  { id: 2, text: "Moi, j’en ai une !", mine: true },
  { id: 3, text: "On se retrouve en bas à 20h45 ?", mine: false },
];

// 02c · Vivre l'événement (dernier écran : pas de "Passer")
export default function OnBoarding3() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);

  // Commencer : on ne reverra plus l'onboarding, on ouvre Explore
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
      step={2}
      kicker="03 / Vivre l’événement"
      title="Tout l’event au même endroit."
      text="Discutez avec les invités, lancez un sondage et suivez le compte à rebours jusqu’au jour J."
      cta="Commencer"
      onNext={finish}
      visual={
        <Prune style={{ flex: 1, padding: 14 }}>
          <View style={{ flex: 1, backgroundColor: colors.page, borderRadius: radius.l, padding: 12, gap: 10 }}>
            {MESSAGES.map((m) => (
              <View
                key={m.id}
                style={{
                  alignSelf: m.mine ? "flex-end" : "flex-start",
                  maxWidth: "80%",
                  backgroundColor: m.mine ? colors.rose : colors.white,
                  borderRadius: 18,
                  borderBottomRightRadius: m.mine ? 6 : 18,
                  borderBottomLeftRadius: m.mine ? 18 : 6,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                }}
              >
                <AppText variant="small" style={{ color: colors.text }}>
                  {m.text}
                </AppText>
              </View>
            ))}
          </View>
        </Prune>
      }
    />
  );
}
