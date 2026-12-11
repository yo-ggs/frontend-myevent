import { Image, View } from 'react-native';
import AppText from './AppText';
import Prune from './Prune';
import Glass from './Glass';
import { colors, fonts } from '../../styles/theme';

// Avatar rond : photo si disponible, sinon initiales sur rose / prune / verre.
export default function Avatar({
  name,
  uri,
  size = 40,
  color = 'rose',
}: {
  name: string;
  uri?: string;
  size?: number;
  color?: 'rose' | 'prune' | 'verre';
}) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const ring = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: colors.white,
    overflow: 'hidden' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  if (uri) return <Image source={{ uri }} style={ring} />;
  const fontSize = Math.max(12, size * 0.4);
  const label = (
    <AppText
      variant="small"
      style={{
        fontFamily: fonts.title, // police des titres, comme les compteurs du profil
        fontSize,
        lineHeight: Math.round(fontSize * 1.2), // sinon le lineHeight 18 de « small » coupe les grandes initiales
        color: color === 'rose' ? colors.onRose : color === 'prune' ? colors.onPrune : colors.text,
      }}
    >
      {initials}
    </AppText>
  );
  if (color === 'prune')
    return (
      <Prune rounded={size / 2} style={ring}>
        {label}
      </Prune>
    );
  if (color === 'verre')
    return (
      <Glass rounded={size / 2} style={[ring, { borderColor: colors.white, borderWidth: 2 }]}>
        {label}
      </Glass>
    );
  return <View style={[ring, { backgroundColor: colors.rose }]}>{label}</View>;
}

export function AvatarStack({
  names,
  uris = [],
  extra,
  size = 36,
}: {
  names: string[];
  uris?: (string | undefined)[]; // photo de chaque personne, dans le même ordre que names
  extra?: number;
  size?: number;
}) {
  const palette: ('rose' | 'prune' | 'verre')[] = ['rose', 'prune', 'verre'];
  return (
    <View style={{ flexDirection: 'row' }}>
      {names.map((n, i) => (
        <View key={n + i} style={{ marginLeft: i ? -10 : 0 }}>
          <Avatar name={n} uri={uris[i]} size={size} color={palette[i % 3]} />
        </View>
      ))}
      {!!extra && (
        <View style={{ marginLeft: -10 }}>
          <Avatar name={`+ ${extra}`} size={size} color="verre" />
        </View>
      )}
    </View>
  );
}
