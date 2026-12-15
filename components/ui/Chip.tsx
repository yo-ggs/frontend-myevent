import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import AppText from './AppText';
import Glass from './Glass';
import { colors, radius } from '../../styles/theme';

// Chip / filtre / onglet en pilule. Actif : rose. Inactif : verre.
// count : un petit rond rose sur le coin, comme celui des notifs (il ne prend pas de largeur).
export default function Chip({
  label,
  active,
  onPress,
  style,
  flat,
  compact,
  activeTextColor,
  count,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  flat?: boolean;
  compact?: boolean;
  activeTextColor?: string;
  count?: number;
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
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      accessibilityValue={count !== undefined ? { text: String(count) } : undefined}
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
      {count !== undefined && (
        <View style={styles.count}>
          <AppText testID='chip-count' variant='micro' style={{ color: colors.onRose }}>
            {count > 99 ? '99+' : count}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Le rond : même taille et même rose que celui des notifs dans la barre d'onglets,
  // avec un liseré de la couleur du fond pour rester visible sur un chip rose (actif)
  count: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.page,
    backgroundColor: colors.rose,
  },
});
