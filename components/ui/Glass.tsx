import { ReactNode } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius } from '../../styles/theme';

// Surface « verre dégradé » du UI kit (champs, cartes, boutons secondaires).
export default function Glass({
  children,
  style,
  rounded = radius.l,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  rounded?: number;
}) {
  return (
    <LinearGradient
      colors={gradients.glass}
      locations={[0, 0.55, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.glass, { borderRadius: rounded }, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  glass: { borderWidth: 1, borderColor: colors.glassBorder, overflow: 'hidden' },
});
