import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import Glass from './Glass';
import Icon, { IconName } from './Icon';
import { colors, radius } from '../../styles/theme';

// Bouton carré 44 px avec une icône (retour, réglages, calendrier…).
export default function IconButton({
  icon,
  onPress,
  variant = 'verre',
  size = 44,
  iconSize = 20,
  label,
  style,
}: {
  icon: IconName;
  onPress?: () => void;
  variant?: 'verre' | 'rose' | 'plein';
  size?: number;
  iconSize?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const inner = (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Icon
        name={icon}
        size={iconSize}
        color={
          variant === 'plein' ? colors.onSolid : variant === 'rose' ? colors.onRose : colors.text
        }
      />
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      onPress={onPress}
      style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }, style]}
    >
      {variant === 'verre' ? (
        <Glass rounded={radius.m}>{inner}</Glass>
      ) : (
        <View
          style={{
            borderRadius: variant === 'plein' ? size / 2 : radius.m,
            backgroundColor: variant === 'rose' ? colors.rose : colors.solid,
          }}
        >
          {inner}
        </View>
      )}
    </Pressable>
  );
}
