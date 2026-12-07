import { useFonts } from 'expo-font';
import { Doto_900Black } from '@expo-google-fonts/doto';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk';

// Pour passer aux vraies polices du projet :
// 1. mets Array-Semibold.otf, ClashDisplay-Regular.otf et ClashDisplay-Medium.otf dans assets/fonts/
// 2. remplace les trois lignes ci-dessous par :
//    Title: require('../assets/fonts/Array-Semibold.otf'),
//    Body: require('../assets/fonts/ClashDisplay-Regular.otf'),
//    BodyMedium: require('../assets/fonts/ClashDisplay-Medium.otf'),
export function useAppFonts() {
  const [loaded] = useFonts({
    Title: Doto_900Black,
    Body: SpaceGrotesk_400Regular,
    BodyMedium: SpaceGrotesk_500Medium,
  });
  return loaded;
}
