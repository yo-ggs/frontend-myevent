import { Pressable, View } from 'react-native';
import Prune from './Prune';
import { colors } from '../../styles/theme';

// Interrupteur oui / non. Activé : fond en dégradé prune (comme la barre d'onglets) et pastille rose.
export default function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const knob = (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: value ? colors.rose : colors.white,
      }}
    />
  );
  const box = {
    width: 46,
    height: 28,
    padding: 3,
    justifyContent: 'center' as const,
    alignItems: value ? ('flex-end' as const) : ('flex-start' as const),
  };

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
    >
      {value ? (
        <Prune rounded={14} style={box}>
          {knob}
        </Prune>
      ) : (
        <View
          style={[
            box,
            {
              borderRadius: 14,
              backgroundColor: colors.subtle,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            },
          ]}
        >
          {knob}
        </View>
      )}
    </Pressable>
  );
}
