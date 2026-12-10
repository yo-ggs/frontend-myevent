import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import AppText from './AppText';
import Glass from './Glass';
import { colors, radius } from '../../styles/theme';

// Chip / filtre / onglet en pilule. Actif : rose. Inactif : verre.
export default function Chip({
  label,
  active,
  onPress,
  style,
  flat,
  compact,
  activeTextColor,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  flat?: boolean;
  compact?: boolean;
  activeTextColor?: string;
}) {
  const text = (
    <AppText
      variant='small'
      style={{
        fontFamily: 'BodyMedium',
        color: active ? (activeTextColor ?? colors.onRose) : colors.text,
      }}
      numberOfLines={1}
    >
      {label}
    </AppText>
  );
  const box = {
    height: 34,
    paddingHorizontal: compact ? 8 : 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={style}
    >
      {active ? (
        <View style={[box, { borderRadius: radius.pill, backgroundColor: colors.rose }]}>
          {text}
        </View>
      ) : flat ? (
        <View style={box}>{text}</View>
      ) : (
        <Glass rounded={radius.pill} style={box}>
          {text}
        </Glass>
      )}
    </Pressable>
  );
}
