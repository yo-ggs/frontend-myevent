import { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from './ui';
import { colors, radius } from '../styles/theme';

// Une "page" de l'onboarding (maquettes 02a, 02b, 02c du Figma) :
// grande illustration arrondie, petit titre, grand titre, texte, et un contenu optionnel dessous.
// Le logo, "Passer", les points et le bouton sont communs : ils sont dans OnboardingScreen.
type Props = {
  width: number; // largeur de l'écran : chaque page prend tout l'écran pour le défilement
  kicker: string; // ex. "01 / Créer et partager" (affiché en majuscules)
  title: string;
  text: string;
  visual: ReactNode; // l'illustration
  children?: ReactNode; // contenu en plus sous le texte (ex. les filtres de l'écran 2)
};

export default function OnboardingSlide({ width, kicker, title, text, visual, children }: Props) {
  // Illustration au ratio de la maquette (≈ 6/5), sur toute la largeur moins les marges
  const visualHeight = Math.round((width - 40) * 0.83);

  return (
    // La page défile verticalement si elle est plus haute que l'écran (petits téléphones) ;
    // le glissement gauche / droite reste celui de l'onboarding (pages)
    <ScrollView
      style={{ width, flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 14 }}
      showsVerticalScrollIndicator
    >
      <View style={{ height: visualHeight, borderRadius: radius.xl, overflow: 'hidden' }}>
        {visual}
      </View>
      <AppText variant="label" style={{ marginTop: 4 }}>
        {kicker}
      </AppText>
      <AppText variant="titleXL" style={{ fontSize: 40, lineHeight: 44 }}>
        {title}
      </AppText>
      <AppText variant="body" style={{ color: colors.textSecondary, fontSize: 16, lineHeight: 24 }}>
        {text}
      </AppText>
      {children}
    </ScrollView>
  );
}
