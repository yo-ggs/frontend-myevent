import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors, radius } from '../../styles/theme';

// Bordure dont les couleurs tournent en boucle autour du contenu (panneau de l'organisateur IA).
// Le principe : un grand carré en dégradé tourne derrière le contenu, qui le cache sauf sur
// une fine bande (thickness) tout autour. Le carré fait la diagonale du cadre : il le couvre
// toujours, quel que soit son angle.
export default function RotatingBorder({
  children,
  rounded = radius.xl,
  thickness = 2,
  duration = 3000, // un tour en 3 s
  gradient = [colors.rose, colors.roseLight, colors.prune, colors.rose],
  style,
  innerStyle,
}: {
  children: ReactNode;
  rounded?: number;
  thickness?: number;
  duration?: number;
  gradient?: readonly [string, string, ...string[]];
  style?: StyleProp<ViewStyle>; // le cadre (marges, ombre…)
  innerStyle?: StyleProp<ViewStyle>; // le contenu (fond, padding…)
}) {
  const [diagonal, setDiagonal] = useState(0);
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin, duration]);

  return (
    <View
      testID="rotating-frame"
      style={[{ borderRadius: rounded, padding: thickness, overflow: 'hidden' }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setDiagonal(Math.ceil(Math.hypot(width, height)));
      }}
    >
      {diagonal > 0 && (
        <Animated.View
          testID="rotating-border"
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: diagonal,
            height: diagonal,
            left: '50%',
            top: '50%',
            marginLeft: -diagonal / 2,
            marginTop: -diagonal / 2,
            transform: [
              { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
            ],
          }}
        >
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
      <View style={[{ borderRadius: rounded - thickness }, innerStyle]}>{children}</View>
    </View>
  );
}
