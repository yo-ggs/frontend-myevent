import { View } from "react-native";
import MapView from "react-native-maps";
import { useNavigation } from "@react-navigation/native";
import { useDispatch } from "react-redux";
import { finishOnboarding } from "../../reducers/app";
import OnboardingLayout from "../../components/OnboardingLayout";
import { Chip, Icon } from "../../components/ui";
import { colors, radius } from "../../styles/theme";

// Zone affichée par la carte : centre de Lyon
const LYON = { latitude: 45.758, longitude: 4.835, latitudeDelta: 0.05, longitudeDelta: 0.05 };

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
        <View style={{ flex: 1, borderRadius: radius.xl, overflow: "hidden", borderWidth: 1, borderColor: colors.glassBorder }}>
          {/* Vraie carte en fond, figée : on ne peut ni la déplacer ni zoomer (c'est une illustration) */}
          <MapView
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
            initialRegion={LYON}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            pointerEvents="none"
          />
          {/* Repères posés par-dessus la carte */}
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
                borderWidth: 2,
                borderColor: colors.white,
                backgroundColor: i % 2 ? colors.solid : colors.rose,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="pin" size={16} color={colors.white} />
            </View>
          ))}
          {/* Filtres */}
          <View style={{ position: "absolute", bottom: 14, left: 14, flexDirection: "row", gap: 6 }}>
            <Chip label="Dates" active />
            <Chip label="Distance" />
            <Chip label="Catégories" active />
          </View>
        </View>
      }
    />
  );
}
