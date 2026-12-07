import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import AppText from './AppText';
import Glass from './Glass';
import Icon, { IconName } from './Icon';
import { colors, radius } from '../../theme/tokens';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: 'principal' | 'verre' | 'plein';
  size?: 'M' | 'S';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Bouton du UI kit : Principal (rose), Verre (dégradé), Plein (prune). Taille M (50 px) ou S (36 px, pilule).
export default function Button({ label, onPress, variant = 'principal', size = 'M', icon, loading, disabled, style }: Props) {
  const fg = variant === 'principal' ? colors.onRose : variant === 'plein' ? colors.onSolid : colors.text;
  const h = size === 'M' ? 50 : 36;
  const r = size === 'M' ? radius.m : radius.pill;
  const content = (
    <View style={[styles.row, { height: h, paddingHorizontal: size === 'M' ? 20 : 14 }]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} size={size === 'M' ? 18 : 16} color={fg} />}
          <AppText variant="button" style={{ color: fg, fontSize: size === 'M' ? 15 : 13 }} numberOfLines={1}>{label}</AppText>
        </>
      )}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [{ opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {variant === 'verre' ? (
        <Glass rounded={r}>{content}</Glass>
      ) : (
        <View style={{ borderRadius: r, backgroundColor: variant === 'principal' ? colors.rose : colors.solid }}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
