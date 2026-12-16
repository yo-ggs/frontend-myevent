import { ComponentRef, ReactNode, useEffect, useState } from 'react';
import { Modal, StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { AppState, markTipsSeen } from '../reducers/app';
import { AppText, Button } from './ui';
import { colors, radius } from '../styles/theme';

// Bulles d'aide de la première utilisation : à la 1re visite d'un écran, le fond s'assombrit,
// l'élément expliqué est entouré de rose et une bulle dit quoi faire. Vu une seule fois par écran.

// Les éléments que les bulles peuvent montrer : id → les Views qui les entourent (voir CoachTarget).
// Une liste, car un même id peut être affiché deux fois (ex. la barre d'onglets) : on prend le dernier.
type Target = ComponentRef<typeof View>;
const targets = new Map<string, Target[]>();

const findTarget = (id: string) => targets.get(id)?.at(-1);

// Entoure un élément pour qu'une bulle puisse le montrer : <CoachTarget id='home.create'>…</CoachTarget>
export function CoachTarget({
  id,
  children,
  style,
}: {
  id: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      collapsable={false} // Android : garder la View, sinon elle ne peut pas être mesurée
      style={style}
      ref={(view) => {
        if (!view) return;
        targets.set(id, [...(targets.get(id) ?? []), view]);
        return () => {
          const rest = (targets.get(id) ?? []).filter((other) => other !== view);
          if (rest.length > 0) targets.set(id, rest);
          else targets.delete(id);
        };
      }}
    >
      {children}
    </View>
  );
}

export type CoachStep = {
  target?: string; // id d'un CoachTarget ; sans target, la bulle est au milieu de l'écran
  title: string;
  text: string;
};

type Box = { x: number; y: number; w: number; h: number };

const SHADE = 'rgba(28,16,34,0.72)'; // fond assombri
const PAD = 6; // marge entre l'élément et le cadre rose
const DELAY = 600; // ms : l'écran a fini d'arriver (animation) et de se placer

export default function CoachMarks({
  screen,
  steps,
  ready = true,
}: {
  screen: string; // nom enregistré dans app.tipsSeen (ex. 'home')
  steps: CoachStep[];
  ready?: boolean; // false tant que l'écran charge (les boutons ne sont pas encore affichés)
}) {
  const dispatch = useDispatch();
  const seen = useSelector((state: { app: AppState }) =>
    (state.app.value.tipsSeen ?? []).includes(screen),
  );
  const { width, height } = useWindowDimensions();
  const [shown, setShown] = useState<CoachStep[] | null>(null); // étapes retenues, null : caché
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null); // cadre de l'élément montré

  // Ouverture, une fois l'écran prêt : on saute les étapes dont l'élément n'est pas affiché
  // (ex. « Je participe » quand on est l'organisateur)
  useEffect(() => {
    if (seen || !ready) return;
    const timer = setTimeout(() => {
      const kept = steps.filter((step) => !step.target || findTarget(step.target));
      if (kept.length > 0) setShown(kept);
    }, DELAY);
    return () => clearTimeout(timer);
  }, [seen, ready]);

  // Position de l'élément de l'étape. Hors de l'écran (il faudrait défiler) : bulle au milieu
  const step = shown?.[index];
  useEffect(() => {
    setBox(null);
    const view = step?.target ? findTarget(step.target) : undefined;
    view?.measureInWindow((x, y, w, h) => {
      if (w > 0 && y >= 0 && y + h <= height) setBox({ x, y, w, h });
    });
  }, [step, height]);

  if (seen || !shown || !step) return null;

  const isLast = index === shown.length - 1;
  const finish = () => {
    setShown(null);
    dispatch(markTipsSeen(screen));
  };
  const next = () => (isLast ? finish() : setIndex(index + 1));
  const previous = () => setIndex(index - 1);

  const hole = box && {
    x: box.x - PAD,
    y: box.y - PAD,
    w: box.w + PAD * 2,
    h: box.h + PAD * 2,
  };
  // La bulle se met sous l'élément s'il est dans la moitié haute, sinon au-dessus
  const bubblePlace: ViewStyle = !hole
    ? { top: height / 2 - 100 }
    : hole.y + hole.h / 2 < height / 2
      ? { top: hole.y + hole.h + 12 }
      : { bottom: height - hole.y + 12 };

  return (
    <Modal
      transparent
      visible
      animationType='fade'
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={finish} // bouton retour Android
    >
      {hole ? (
        <>
          {/* 4 rectangles sombres autour de l'élément, qui reste visible au milieu */}
          <View style={[styles.shade, { top: 0, left: 0, right: 0, height: hole.y }]} />
          <View style={[styles.shade, { top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
          <View style={[styles.shade, { top: hole.y, left: 0, width: hole.x, height: hole.h }]} />
          <View
            style={[
              styles.shade,
              { top: hole.y, left: hole.x + hole.w, width: width - hole.x - hole.w, height: hole.h },
            ]}
          />
          <View
            pointerEvents='none'
            style={[styles.frame, { top: hole.y, left: hole.x, width: hole.w, height: hole.h }]}
          />
        </>
      ) : (
        <View style={[styles.shade, StyleSheet.absoluteFill]} />
      )}

      <View style={[styles.bubble, bubblePlace]} accessibilityViewIsModal>
        <AppText variant='label' style={{ color: colors.rose }}>
          {index + 1} / {shown.length}
        </AppText>
        <AppText variant='cardTitle' accessibilityRole='header'>
          {step.title}
        </AppText>
        <AppText variant='body' style={{ color: colors.textSecondary }}>
          {step.text}
        </AppText>
        <View style={styles.actions}>
          {/* Passer à gauche, Précédent et Suivant à droite */}
          {!isLast && <Button size='S' variant='verre' label='Passer' onPress={finish} />}
          <View style={styles.navigation}>
            {index > 0 && (
              <Button size='S' variant='verre' label='Précédent' onPress={previous} />
            )}
            <Button size='S' label={isLast ? 'C’est compris' : 'Suivant'} onPress={next} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', backgroundColor: SHADE },
  frame: {
    position: 'absolute',
    borderRadius: radius.m,
    borderWidth: 2,
    borderColor: colors.rose,
  },
  bubble: {
    position: 'absolute',
    left: 20,
    right: 20,
    gap: 8,
    padding: 18,
    borderRadius: radius.l,
    backgroundColor: colors.page,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  // Précédent et Suivant collés à droite, même quand Passer n'est pas là (dernière bulle)
  navigation: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
});
