import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import AppText from './AppText';
import { colors, gradients } from '../../styles/theme';
import {
  BURST,
  BURST_EXTRA_DELAY,
  BURST_START,
  CONE_CENTER,
  CONE_PATH,
  CONFETTI,
  PINK,
} from './logoShapes';

type Animation = 'popFloat' | 'explosion' | 'none';

type Props = {
  size?: number;
  square?: boolean; // carré prune derrière le cornet
  animation?: Animation;
  // popFloat : appelé à la fin du pop (le flottement continue) ; explosion : à la fin de l'animation
  onEnd?: () => void;
  sound?: boolean; // « pop » de confettis au moment où ils sortent du cornet
};

const CONFETTI_SOUND = require('../../assets/sounds/confetti.wav');

// Point autour duquel un morceau grossit et tourne, en % du logo (ex. '53% 30%')
const origin = ([x, y]: number[]) => `${(x / 48) * 100}% ${(y / 48) * 100}%`;

// Symbole myEvent : cornet rose et confettis, sur le carré prune.
// Chaque morceau est un calque à part (Animated.View) pour pouvoir l'animer seul.
// - popFloat (par défaut) : le cornet rebondit, les confettis sortent un par un, puis flottent en boucle
// - explosion : des billes jaillissent et retombent, puis les confettis se posent (sans flottement)
export function LogoMark({
  size = 36,
  square = true,
  animation = 'popFloat',
  onEnd,
  sound,
}: Props) {
  const k = size / 48; // 1 unité du dessin = k pixels
  const pop = useAudioPlayer(sound && animation !== 'none' ? CONFETTI_SOUND : null);
  const start = animation === 'none' ? 1 : 0; // sans animation, tout est déjà en place

  const cone = useRef(new Animated.Value(start)).current;
  const pops = useRef(CONFETTI.map(() => new Animated.Value(start))).current;
  const floats = useRef(CONFETTI.map(() => new Animated.Value(0))).current;
  const bursts = useRef(BURST.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (animation === 'none') return;
    const extraDelay = animation === 'explosion' ? BURST_EXTRA_DELAY : 0;

    // Le son part quand les premiers confettis (ou les billes de l'explosion) jaillissent
    const soundDelay = animation === 'explosion' ? BURST[0].delay : CONFETTI[0].delay;
    const soundTimer = sound ? setTimeout(() => pop.play(), soundDelay) : undefined;

    const steps = [
      Animated.timing(cone, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      // Easing.out(Easing.back) : le confetti dépasse un peu sa taille puis revient (petit rebond)
      ...pops.map((pop, i) =>
        Animated.timing(pop, {
          toValue: 1,
          duration: 450,
          delay: CONFETTI[i].delay + extraDelay,
          easing: Easing.out(Easing.back(2)),
          useNativeDriver: true,
        }),
      ),
    ];
    if (animation === 'explosion') {
      BURST.forEach((ball, i) =>
        steps.push(
          Animated.timing(bursts[i], {
            toValue: 1,
            duration: 1300,
            delay: ball.delay,
            useNativeDriver: true,
          }),
        ),
      );
    }

    // Flottement : chaque confetti fait l'aller-retour à son propre rythme, pour ne pas bouger ensemble
    const loops = floats.map((float, i) => {
      const half = {
        duration: 1100 + i * 90,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      };
      return Animated.loop(
        Animated.sequence([
          Animated.timing(float, { toValue: 1, ...half }),
          Animated.timing(float, { toValue: 0, ...half }),
        ]),
      );
    });

    // En explosion, on laisse le logo posé 300 ms avant de prévenir que c'est fini
    const intro = Animated.sequence([
      Animated.parallel(steps),
      Animated.delay(animation === 'explosion' ? 300 : 0),
    ]);
    intro.start(({ finished }) => {
      if (!finished) return;
      if (animation === 'popFloat') loops.forEach((loop) => loop.start());
      onEnd?.();
    });

    // L'écran se ferme : on arrête tout
    return () => {
      clearTimeout(soundTimer);
      intro.stop();
      loops.forEach((loop) => loop.stop());
    };
  }, []);

  return (
    <View
      style={{ width: size, height: size }}
      accessible // les lecteurs d'écran lisent « myEvent », pas chaque morceau
      accessibilityRole="image"
      accessibilityLabel="myEvent"
    >
      {square && (
        <Svg width={size} height={size} viewBox="0 0 48 48" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="prune" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={gradients.prune[0]} />
              <Stop offset="0.58" stopColor={gradients.prune[1]} />
              <Stop offset="1" stopColor={gradients.prune[2]} />
            </LinearGradient>
          </Defs>
          <Rect x={1} y={1} width={46} height={46} rx={14} fill="url(#prune)" />
        </Svg>
      )}

      {/* Billes de l'explosion (sous le cornet) : elles montent, puis tombent en disparaissant */}
      {animation === 'explosion' &&
        BURST.map((ball, i) => (
          <Animated.View
            key={`ball-${i}`}
            style={{
              position: 'absolute',
              left: (BURST_START[0] - ball.r) * k,
              top: (BURST_START[1] - ball.r) * k,
              width: ball.r * 2 * k,
              height: ball.r * 2 * k,
              borderRadius: ball.r * k,
              backgroundColor: ball.color,
              opacity: bursts[i].interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1, 0] }),
              transform: [
                {
                  translateX: bursts[i].interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [0, ball.to[0] * k, ball.to[0] * k],
                  }),
                },
                {
                  translateY: bursts[i].interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [0, ball.to[1] * k, (ball.to[1] + 26) * k],
                  }),
                },
                {
                  scale: bursts[i].interpolate({
                    inputRange: [0, 0.35, 1],
                    outputRange: [0, 1, 0.6],
                  }),
                },
              ],
            }}
          />
        ))}

      {/* Cornet : grossit de 0 à 1,12 puis 1, en tournant légèrement */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: origin(CONE_CENTER),
            transform: [
              { scale: cone.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1.12, 1] }) },
              {
                rotate: cone.interpolate({
                  inputRange: [0, 0.6, 1],
                  outputRange: ['-20deg', '6deg', '0deg'],
                }),
              },
            ],
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d={CONE_PATH} fill={PINK} fillRule="evenodd" />
        </Svg>
      </Animated.View>

      {/* Confettis : sortent du cornet (pop), puis flottent (float) */}
      {CONFETTI.map((piece, i) => {
        const pop = pops[i];
        const float = floats[i];
        const move = (axis: number) =>
          Animated.add(
            pop.interpolate({ inputRange: [0, 1], outputRange: [piece.from[axis] * k, 0] }),
            float.interpolate({ inputRange: [0, 1], outputRange: [0, piece.float[axis] * k] }),
          );
        return (
          <Animated.View
            key={`confetti-${i}`}
            style={[
              StyleSheet.absoluteFill,
              {
                transformOrigin: origin(piece.center),
                transform: [
                  { translateX: move(0) },
                  { translateY: move(1) },
                  { scale: pop },
                  {
                    rotate: float.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', `${piece.float[2]}deg`],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={size} height={size} viewBox="0 0 48 48">
              {piece.d ? (
                <Path
                  d={piece.d}
                  fill="none"
                  stroke={piece.color}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              ) : (
                <Circle cx={piece.center[0]} cy={piece.center[1]} r={piece.r} fill={piece.color} />
              )}
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

// Logo complet : symbole + nom de l'app
export default function Logo({ size = 22, onDark }: { size?: number; onDark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <LogoMark size={size * 1.4} />
      <AppText
        variant="titleM"
        style={{ fontSize: size, lineHeight: size + 2, color: onDark ? colors.white : colors.text }}
      >
        myEvent
      </AppText>
    </View>
  );
}
