import { Modal, StyleSheet, View } from 'react-native';
import { LogoMark } from './Logo';
import Prune from './Prune';

type Props = {
  visible: boolean;
  // true : plein écran prune, pour une transition avant la page suivante (compte, event créé)
  // false : le logo apparaît par-dessus l'écran, sans fond (invitations, « je participe »)
  withBackground?: boolean;
  onFinish: () => void; // appelé quand l'animation est terminée (~1,8 s)
};

// Explosion de confettis du logo, affichée par-dessus toute l'app
export default function Explosion({ visible, withBackground, onFinish }: Props) {
  // Le logo n'existe que pendant que la fenêtre est ouverte : l'animation repart de zéro à chaque fois
  const logo = <LogoMark size={160} square={false} animation="explosion" onEnd={onFinish} />;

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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
