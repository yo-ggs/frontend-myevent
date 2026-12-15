import { Pressable, View } from 'react-native';
import { AppText, Glass, Icon } from '../ui';
import { IconName } from '../ui/Icon';
import { colors, radius } from '../../styles/theme';

// Un choix Public / Privé (icône, titre, petite explication), le même dans « Nouvel event »
// et « Modifier l'event ». Le choix actif a une bordure rose.
export default function VisibilityOption({
  active,
  icon,
  title,
  hint,
  onPress,
}: {
  active: boolean;
  icon: IconName;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1 }}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      accessibilityLabel={title}
    >
      <Glass
        rounded={radius.m}
        style={{
          padding: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderWidth: active ? 1.5 : 1,
          borderColor: active ? colors.rose : colors.glassBorder,
        }}
      >
        <Icon name={icon} size={18} color={active ? colors.rose : colors.text} />
        <View>
          <AppText variant="cardTitle">{title}</AppText>
          <AppText variant="micro">{hint}</AppText>
        </View>
      </Glass>
    </Pressable>
  );
}
