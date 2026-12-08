import { Image } from "react-native";
import OnboardingSlide from "../../components/OnboardingSlide";

// 02a · Créer et partager
// Photo extraite de la maquette Figma : à remplacer par l'export Figma en haute définition (même nom de fichier)
export default function OnBoarding1({ width }: { width: number }) {
  return (
    <OnboardingSlide
      width={width}
      kicker="01 / Créer et partager"
      title="Créez l’événement. Partagez-le."
      text="Privé ou public, créez votre événement et partagez-le en quelques clics. Il ne reste plus qu’à vous retrouver."
      visual={
        <Image
          source={require("../../assets/images/onboarding-create.jpg")}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
          accessibilityLabel="Des amis réunis autour d'un gâteau d'anniversaire"
        />
      }
    />
  );
}
