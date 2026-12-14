import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleProp, TextStyle, View } from 'react-native';
import AppText from './AppText';
import { type } from '../../styles/theme';

type Props = {
  children: string;
  variant?: keyof typeof type;
  style?: StyleProp<TextStyle>;
  align?: 'center' | 'left'; // position du texte quand il tient dans la largeur (centré par défaut)
};

const PAUSE = 1500; // pause au début et à la fin du texte (ms)
const MS_PER_PX = 30; // vitesse constante : environ 33 px par seconde

// Texte sur une ligne : fixe s'il tient dans la largeur, sinon il défile en boucle
// (pause au début, glisse jusqu'à la fin, pause, revient). Animated de React Native, useNativeDriver.
export default function MarqueeText({ children, variant, style, align = 'center' }: Props) {
  const [boxWidth, setBoxWidth] = useState(0); // largeur disponible (onLayout)
  const [textWidth, setTextWidth] = useState(0); // largeur réelle du texte (onContentSizeChange)
  const offset = useRef(new Animated.Value(0)).current;
  const overflow = boxWidth > 0 ? textWidth - boxWidth : 0; // > 0 : le texte dépasse

  useEffect(() => {
    offset.setValue(0);
    if (overflow <= 0) return;
    const duration = overflow * MS_PER_PX;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(PAUSE),
        Animated.timing(offset, {
          toValue: -overflow,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.delay(PAUSE),
        Animated.timing(offset, {
          toValue: 0,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop(); // arrêt quand l'écran disparaît
  }, [overflow, offset]);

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
          justifyContent: align === 'left' ? 'flex-start' : 'center',
        }}
        onContentSizeChange={(w) => setTextWidth(w)}
      >
        <Animated.View testID='marquee-text' style={{ transform: [{ translateX: offset }] }}>
          <AppText variant={variant} numberOfLines={1} style={style}>
            {children}
          </AppText>
        </Animated.View>
      </ScrollView>
    </View>
  );
}
