import { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText, Button, Logo } from "./ui";
import { colors } from "../styles/theme";

// Gabarit commun aux 3 écrans d'onboarding (maquettes 02a, 02b, 02c du Figma).
// Chaque écran ne donne que ses textes, son illustration et ses actions.
type Props = {
  step: 0 | 1 | 2; // écran actif, pour les 3 points de progression
  kicker: string; // petit titre, ex. "01 / Créer et partager"
  title: string;
  text: string;
  visual: ReactNode; // l'illustration en haut de l'écran
  cta: string; // texte du bouton principal
  onNext: () => void;
  onSkip?: () => void; // si absent, "Passer" n'est pas affiché
};

export default function OnboardingLayout({ step, kicker, title, text, visual, cta, onNext, onSkip }: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.page }}>
      <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 16 }}>
        {/* En-tête : logo + Passer */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 32 }}>
          <Logo size={16} />
          {onSkip && (
            <AppText variant="button" onPress={onSkip} accessibilityRole="button">
              Passer
            </AppText>
          )}
        </View>

        {/* Illustration */}
        <View style={{ flex: 1, maxHeight: 320 }}>{visual}</View>

        {/* Textes */}
        <AppText variant="label">{kicker}</AppText>
        <AppText variant="titleXL" style={{ fontSize: 30, lineHeight: 33 }}>
          {title}
        </AppText>
        <AppText variant="body" style={{ color: colors.textSecondary }}>
          {text}
        </AppText>

        <View style={{ flex: 1 }} />

        {/* Points de progression : le point actif est allongé et rose */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{ width: i === step ? 26 : 8, height: 8, borderRadius: 4, backgroundColor: i === step ? colors.rose : colors.divider }}
            />
          ))}
        </View>

        <Button label={cta} onPress={onNext} />
      </View>
    </SafeAreaView>
  );
}
