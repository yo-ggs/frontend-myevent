import { Modal, StyleSheet, View } from 'react-native';
import { LogoMark } from './Logo';
import Prune from './Prune';
import AppText from './AppText';
import { colors, space } from '../../styles/theme';

type Props = {
  visible: boolean;
  // true : plein écran prune, pour une transition avant la page suivante (compte, event créé)
  // false : le logo apparaît par-dessus l'écran, sans fond (invitations, « je participe »)
  withBackground?: boolean;
  title?: string; // gros texte sous le logo (ex. « Bienvenue Sam »)
  message?: string; // petite ligne sous le titre
  onFinish: () => void; // appelé quand l'animation est terminée (~1,8 s, + 1,5 s s'il y a un texte)
};

// Explosion de confettis du logo, affichée par-dessus toute l'app
export default function Explosion({ visible, withBackground, title, message, onFinish }: Props) {
  // Avec un texte, on laisse 1,5 s de plus pour avoir le temps de le lire
  const handleEnd = () => (title ? setTimeout(onFinish, 1500) : onFinish());

  // Le logo n'existe que pendant que la fenêtre est ouverte : l'animation repart de zéro à chaque fois
  const logo = (
    <>
      <LogoMark size={160} square={false} animation="explosion" onEnd={handleEnd} sound />
      {!!title && (
        <AppText variant="titleL" style={styles.text}>
          {title}
        </AppText>
      )}
      {!!message && (
        <AppText variant="body" style={styles.text}>
          {message}
        </AppText>
      )}
    </>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      {withBackground ? (
        <Prune rounded={0} style={styles.center}>
          {logo}
        </Prune>
      ) : (
        <View style={styles.center}>{logo}</View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.m,
    paddingHorizontal: space.xxl,
  },
  text: { color: colors.white, textAlign: 'center' },
});
