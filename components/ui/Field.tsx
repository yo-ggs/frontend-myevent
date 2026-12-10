import { ComponentRef, forwardRef } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import Glass from './Glass';
import Icon, { IconName } from './Icon';
import { colors, fonts, radius } from '../../styles/theme';

type Props = TextInputProps & {
  icon?: IconName;
  actionIcon?: IconName;
  onAction?: () => void;
  actionLabel?: string; // nom de l'icône d'action pour l'accessibilité (et les tests)
  onDark?: boolean; // champ posé sur une photo (écrans de connexion)
  containerStyle?: StyleProp<ViewStyle>;
};

// Champ de saisie en verre dégradé, 48 px, rayon 20.
const Field = forwardRef<ComponentRef<typeof TextInput>, Props>(
  ({ icon, actionIcon, onAction, actionLabel, onDark, containerStyle, style, ...input }, ref) => {
    const fg = onDark ? colors.white : colors.text;
    const inner = (
      <View style={styles.row}>
        {icon && (
          <Icon
            name={icon}
            size={18}
            color={onDark ? 'rgba(255,255,255,0.8)' : colors.textSecondary}
          />
        )}
        <TextInput
          ref={ref}
          placeholderTextColor={onDark ? 'rgba(255,255,255,0.75)' : colors.textMuted}
          style={[styles.input, { color: fg }, style]}
          {...input}
        />
        {actionIcon && (
          <Pressable
            onPress={onAction}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
          >
            <Icon name={actionIcon} size={18} color={fg} />
          </Pressable>
        )}
      </View>
    );
    if (onDark) return <View style={[styles.dark, containerStyle]}>{inner}</View>;
    return (
      <Glass rounded={radius.l} style={containerStyle}>
        {inner}
      </Glass>
    );
  },
);

export default Field;

const styles = StyleSheet.create({
  row: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, height: '100%' },
  dark: {
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
});
