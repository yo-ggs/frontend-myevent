import { ReactNode } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppText from './AppText';
import IconButton from './IconButton';
import MarqueeText from './MarqueeText';

// En-tête : bouton retour + titre (+ action à droite).
export default function Header({
  title,
  subtitle,
  right,
  back = true,
  center,
  marquee,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  back?: boolean;
  center?: boolean;
  marquee?: boolean; // titre qui défile s'il est trop long (au lieu d'être coupé par « … »)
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
        {marquee ? (
          <View style={{ flexDirection: 'row' }}>
            <MarqueeText variant={center ? 'titleM' : 'titleL'} align={center ? 'center' : 'left'}>
              {title}
            </MarqueeText>
          </View>
        ) : (
          <AppText variant={center ? 'titleM' : 'titleL'} numberOfLines={1}>
            {title}
          </AppText>
        )}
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
