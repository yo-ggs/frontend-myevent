import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import AppText from './AppText';
import Glass from './Glass';
import Prune from './Prune';
import Icon, { IconName } from './Icon';
import { colors, radius } from '../../styles/theme';

type Variant = 'principal' | 'verre' | 'verreRose' | 'plein';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'M' | 'S';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Couleur du texte et de l'icône selon la variante
const FG: Record<Variant, string> = {
  principal: colors.white, // rose → texte blanc
  plein: colors.onSolid, // prune → texte blanc
  verre: colors.text,
  verreRose: colors.rose, // verre → texte rose (ex. « Retirer », « Ajouté »)
};

// Bouton du UI kit : Principal (rose), Verre (dégradé), Verre rose (dégradé + texte rose), Plein (dégradé prune).
// Taille M (50 px) ou S (36 px, pilule).
export default function Button({
  label,
  onPress,
  variant = 'principal',
  size = 'M',
  icon,
  loading,
  disabled,
  style,
}: Props) {
  const fg = FG[variant];
  const h = size === 'M' ? 50 : 36;
  const r = size === 'M' ? radius.m : radius.pill;
  const content = (
    <View style={[styles.row, { height: h, paddingHorizontal: size === 'M' ? 20 : 14 }]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={size === 'M' ? 18 : 16} color={fg} />}
          <AppText
            variant="button"
            style={{ color: fg, fontSize: size === 'M' ? 15 : 13 }}
            numberOfLines={1}
          >
            {label}
          </AppText>
        </>
      )}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {variant === 'verre' || variant === 'verreRose' ? (
        <Glass rounded={r}>{content}</Glass>
      ) : variant === 'plein' ? (
        <Prune rounded={r}>{content}</Prune>
      ) : (
        <View style={{ borderRadius: r, backgroundColor: colors.rose }}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
