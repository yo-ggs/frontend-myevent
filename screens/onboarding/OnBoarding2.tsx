import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useDispatch } from "react-redux";
import { finishOnboarding } from "../../reducers/app";
import OnboardingLayout from "../../components/OnboardingLayout";
import { Chip, Glass, Icon } from "../../components/ui";
import { colors, radius } from "../../styles/theme";

// Position des repères sur la mini-carte (en % de la carte)
const PINS = [
  { top: "22%", left: "18%" },
  { top: "40%", left: "60%" },
  { top: "62%", left: "30%" },
  { top: "30%", left: "78%" },
] as const;

// 02b · Trouver un événement
export default function OnBoarding2() {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  const finish = () => {
    dispatch(finishOnboarding());
    navigation.reset({ index: 0, routes: [{ name: "Explore" }] });
  };

  return (
    <OnboardingLayout
      step={1}
      kicker="02 / Trouver un événement"
      title="Vos critères. Votre prochaine sortie."
      text="Trouvez un événement public selon vos envies : filtrez par date, distance ou catégorie, ou explorez directement la carte."
      cta="Continuer"
      onNext={() => navigation.navigate("OnBoarding3")}
      onSkip={finish}
      visual={
        <Glass rounded={radius.xl} style={{ flex: 1, backgroundColor: "#EEE9F0" }}>
          {PINS.map((p, i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                top: p.top,
                left: p.left,
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: i % 2 ? colors.solid : colors.rose,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="pin" size={16} color={colors.white} />
            </View>
          ))}
          <View style={{ position: "absolute", bottom: 14, left: 14, flexDirection: "row", gap: 6 }}>
            <Chip label="Dates" active />
            <Chip label="Distance" />
            <Chip label="Catégories" active />
          </View>
        </Glass>
      }
    />
  );
}
