import { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Wave from './Wave';
import { colors, radius } from '../../styles/theme';

// Champ rempli par l'assistant IA : bordure rose, et une vague rose qui passe quand il se remplit.
// waveKey : changer sa valeur rejoue la vague (l'IA a de nouveau modifié ce champ).
export default function AiHighlight({
  on,
  waveKey,
  rounded = radius.l,
  style,
  children,
}: {
  on: boolean;
  waveKey?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={style}>
      {children}
      {on && (
        <View
          pointerEvents="none"
          testID="ai-highlight"
          style={[StyleSheet.absoluteFill, styles.border, { borderRadius: rounded }]}
        >
          <Wave key={waveKey} rounded={rounded} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  border: { borderWidth: 1.5, borderColor: colors.rose },
});
