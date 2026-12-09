import { ReactNode } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { gradients, radius } from '../../styles/theme';

// Bloc fort « dégradé prune » (prochain event, couvertures, stats).
export default function Prune({
  children,
  style,
  rounded = radius.xl,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  rounded?: number;
}) {
  return (
    <LinearGradient
      colors={gradients.prune}
      locations={[0, 0.58, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ borderRadius: rounded, overflow: 'hidden' }, style]}
    >
      {children}
    </LinearGradient>
  );
}
