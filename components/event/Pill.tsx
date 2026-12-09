import { View } from 'react-native';
import { AppText, Icon } from '../ui';
import { IconName } from '../ui/Icon';
import { colors, radius } from '../../styles/theme';

// Petite bulle posée sur la photo d'un event (type « Soirée », « Privé » / « Public »)
export default function Pill({
  label,
  icon,
  rose,
}: {
  label: string;
  icon?: IconName;
  rose?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        alignSelf: 'flex-start',
        height: 26,
        paddingHorizontal: 11,
        borderRadius: radius.pill,
        backgroundColor: rose ? colors.rose : colors.white,
      }}
    >
      {icon && <Icon name={icon} size={12} color={rose ? colors.white : colors.rose} />}
      <AppText
        variant="small"
        style={{
          fontSize: 12,
          lineHeight: 15,
          fontFamily: 'BodyMedium',
          color: rose ? colors.white : colors.rose,
        }}
      >
        {label}
      </AppText>
    </View>
  );
}
