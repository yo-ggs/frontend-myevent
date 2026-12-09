import { ReactNode } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppText from './AppText';
import IconButton from './IconButton';

// En-tête : bouton retour + titre (+ action à droite).
export default function Header({
  title,
  subtitle,
  right,
  back = true,
  center,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  back?: boolean;
  center?: boolean;
}) {
  const navigation = useNavigation();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        justifyContent: center ? 'space-between' : 'flex-start',
      }}
    >
      {back ? (
        <IconButton icon="back" label="Retour" onPress={() => navigation.goBack()} />
      ) : center ? (
        <View style={{ width: 44 }} />
      ) : null}
      <View style={{ flex: center ? 0 : 1 }}>
        <AppText variant={center ? 'titleM' : 'titleL'} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle && (
          <AppText variant="micro" style={{ marginTop: 3 }}>
            {subtitle}
          </AppText>
        )}
      </View>
      {right ?? (center ? <View style={{ width: 44 }} /> : null)}
    </View>
  );
}
