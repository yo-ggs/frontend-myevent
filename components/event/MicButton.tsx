import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '../ui';
import { colors } from '../../styles/theme';

const SIZE = 64;
const WAVE_MS = 1400; // un halo grandit et s'efface en 1,4 s
const BOUNCE_MS = 350; // le micro grossit en 0,35 s, puis revient

// Bouton micro de l'assistant IA, pour voir d'un coup d'œil si l'app écoute :
// - ouvert (on écoute) : micro rose qui rebondit, entouré de halos qui partent en vague ;
// - éteint : micro barré, prune.
// Un appui ouvre le micro, ou envoie tout de suite ce qui a été dit s'il est ouvert.
export default function MicButton({
  on,
  disabled,
  onPress,
}: {
  on: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  // bounce : 0 → 1 → 0 (taille du micro). wave : 0 → 1 (un halo grandit et s'efface).
  // Les 2 halos suivent wave, le 2e avec une demi-vague d'avance (0,5 → 1, puis 0 → 0,5).
  const anim = useRef(
    (() => {
      const bounce = new Animated.Value(0);
      const wave = new Animated.Value(0);
      const waves = [
        wave.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
        wave.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0.5, 1, 0, 0.5] }),
      ];
      return { bounce, wave, waves };
    })(),
  ).current;

  useEffect(() => {
    if (!on) return;
    const timing = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loops = [
      Animated.loop(
        Animated.sequence([timing(anim.bounce, 1, BOUNCE_MS), timing(anim.bounce, 0, BOUNCE_MS)]),
      ),
      Animated.loop(timing(anim.wave, 1, WAVE_MS)),
    ];
    loops.forEach((loop) => loop.start());
    return () => {
      loops.forEach((loop) => loop.stop());
      anim.bounce.setValue(0);
      anim.wave.setValue(0);
    };
  }, [on, anim]);

  return (
    <View style={styles.box}>
      {on &&
        anim.waves.map((progress, i) => (
          <Animated.View
            key={i}
            testID="mic-halo"
            pointerEvents="none"
            style={[
              styles.halo,
              {
                opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
                transform: [
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) },
                ],
              },
            ]}
          />
        ))}
      <Animated.View
        style={{
          transform: [
            { scale: anim.bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
          ],
        }}
      >
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={on ? 'Envoyer l’enregistrement' : 'Parler'}
          accessibilityState={{ selected: on, disabled }}
          style={({ pressed }) => [
            styles.mic,
            on ? styles.micOn : styles.micOff,
            (pressed || disabled) && { opacity: 0.6 },
          ]}
        >
          <Icon name={on ? 'mic' : 'micOff'} size={28} color={colors.onRose} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.rose,
  },
  mic: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micOn: { backgroundColor: colors.rose },
  micOff: { backgroundColor: colors.prune },
});
