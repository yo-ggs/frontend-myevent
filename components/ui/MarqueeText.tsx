import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleProp, TextStyle, View } from 'react-native';
import AppText from './AppText';
import { type } from '../../styles/theme';

type Props = {
  children: string;
  variant?: keyof typeof type;
  style?: StyleProp<TextStyle>;
  align?: 'center' | 'left'; // position du texte quand il tient dans la largeur (centré par défaut)
  // Largeur cachée de chaque côté (ex. sous des boutons, + un espace) : le texte défile
  // dès qu'il ne tient pas dans ce qui reste visible
  inset?: number;
};

const GAP = 48; // espace entre la fin du texte et son retour (px)
const MS_PER_PX = 20; // vitesse constante : 50 px par seconde

// Texte sur une ligne : fixe s'il tient dans la largeur, sinon il défile en continu vers la gauche
// (bandeau). Au départ, le texte commence au centre puis glisse vers la gauche. Il est affiché
// deux fois : quand la 1re copie est sortie, la 2e est à sa place et la boucle repart de 0
// sans à-coup. Animated de React Native, useNativeDriver.
export default function MarqueeText({
  children,
  variant,
  style,
  align = 'center',
  inset = 0,
}: Props) {
  const [boxWidth, setBoxWidth] = useState(0); // largeur disponible (onLayout)
  const [textWidth, setTextWidth] = useState(0); // largeur réelle du texte (onLayout de la 1re copie)
  const offset = useRef(new Animated.Value(0)).current;
  const scrolling = boxWidth > 0 && textWidth > boxWidth - 2 * inset; // le texte dépasse → il défile

  useEffect(() => {
    if (!scrolling) {
      offset.setValue(0);
      return;
    }
    const start = boxWidth / 2; // 1re lettre au centre de la boîte
    const distance = textWidth + GAP; // une copie + l'espace
    const slide = (from: number) =>
      Animated.timing(offset, {
        toValue: -distance,
        duration: (from + distance) * MS_PER_PX, // même vitesse pour l'entrée et la boucle
        easing: Easing.linear,
        useNativeDriver: true,
      });
    offset.setValue(start);
    // entrée : du centre jusqu'au point de boucle, puis boucle continue de 0 à -distance.
    // On remet 0 à la main : avec useNativeDriver, Animated.loop ne revient pas au départ
    // et repartirait de -distance (le texte resterait figé).
    slide(start).start(({ finished }) => {
      if (!finished) return;
      offset.setValue(0);
      Animated.loop(slide(0)).start();
    });
    return () => offset.stopAnimation(); // arrêt (entrée ou boucle) quand l'écran disparaît
  }, [scrolling, boxWidth, textWidth, offset]);

  return (
    <View
      testID='marquee-box'
      style={{ flex: 1, overflow: 'hidden' }}
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
    >
      {/* ScrollView horizontal (non défilable à la main) : le texte y garde sa largeur réelle,
          sans retour à la ligne. Centré (ou à gauche) quand il tient dans la largeur. */}
      <ScrollView
        testID='marquee-scroll'
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: align === 'left' || scrolling ? 'flex-start' : 'center',
        }}
      >
        <Animated.View
          testID='marquee-text'
          style={{ flexDirection: 'row', gap: GAP, transform: [{ translateX: offset }] }}
        >
          <View testID='marquee-copy' onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}>
            <AppText variant={variant} numberOfLines={1} style={style}>
              {children}
            </AppText>
          </View>
          {/* 2e copie, seulement pendant le défilement (cachée aux lecteurs d'écran) */}
          {scrolling && (
            <View accessibilityElementsHidden importantForAccessibility='no-hide-descendants'>
              <AppText variant={variant} numberOfLines={1} style={style}>
                {children}
              </AppText>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}
