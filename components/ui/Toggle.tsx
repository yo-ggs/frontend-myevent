import { Pressable, View } from 'react-native';
import { colors } from '../../styles/theme';

// Interrupteur oui / non.
export default function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{
        width: 46,
        height: 28,
        borderRadius: 14,
        padding: 3,
        justifyContent: 'center',
        alignItems: value ? 'flex-end' : 'flex-start',
        backgroundColor: value ? colors.solid : colors.subtle,
        borderWidth: value ? 0 : 1,
        borderColor: colors.glassBorder,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: value ? colors.rose : colors.white,
        }}
      />
    </Pressable>
  );
}
