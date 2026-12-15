import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

// Vague de lumière qui traverse un bloc de gauche à droite (effet « l'IA travaille »).
// À poser dans un bloc : elle le recouvre entièrement, sans bloquer les appuis.
// loop : la vague repasse en boucle ; sinon elle passe une seule fois (changer sa key pour la rejouer).
// color : couleur au centre de la vague, en rgba (les bords sont la même couleur, transparente).
export default function Wave({
  loop = false,
  color = 'rgba(255,61,139,0.35)',
  rounded = 0,
  duration = 1400,
}: {
  loop?: boolean;
  color?: string;
  rounded?: number;
  duration?: number;
}) {
  const [width, setWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!width) return; // taille pas encore connue
    progress.setValue(0);
    const pass = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    });
    // En boucle : une petite pause entre deux vagues
    const animation = loop ? Animated.loop(Animated.sequence([pass, Animated.delay(500)])) : pass;
    animation.start();
    return () => animation.stop();
  }, [width, loop, duration, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-width, width] });
  const clear = color.replace(/[\d.]+\)$/, '0)'); // même couleur, transparente

  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[StyleSheet.absoluteFill, { borderRadius: rounded, overflow: 'hidden' }]}
    >
      <Animated.View style={{ width, height: '100%', transform: [{ translateX }] }}>
        <LinearGradient
          colors={[clear, color, clear]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}
