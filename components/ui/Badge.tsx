import { View } from 'react-native';
import AppText from './AppText';
import { colors } from '../../styles/theme';

export default function Badge({
  label,
  variant = 'soft',
}: {
  label: string;
  variant?: 'soft' | 'rose' | 'neutral';
}) {
  const bg =
    variant === 'rose' ? colors.rose : variant === 'neutral' ? colors.subtle : colors.roseSoft;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: bg,
      }}
    >
      <AppText variant="micro" style={{ color: variant === 'rose' ? colors.onRose : colors.text }}>
        {label}
      </AppText>
    </View>
  );
}
