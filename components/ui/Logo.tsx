import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import AppText from './AppText';
import { colors } from '../../styles/theme';

// Symbole myEvent : soleil rose qui se couche sur l'horizon.
export function LogoMark({ size = 36, light }: { size?: number; light?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={1} y={1} width={46} height={46} rx={14} fill={light ? colors.white : colors.solid} />
      <Path d="M11 30a13 13 0 0 1 26 0z" fill={colors.rose} />
      <Path
        d="M8 34.5h32"
        stroke={light ? colors.solid : colors.white}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default function Logo({ size = 22, onDark }: { size?: number; onDark?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <LogoMark size={size * 1.4} />
      <AppText
        variant="titleM"
        style={{ fontSize: size, lineHeight: size + 2, color: onDark ? colors.white : colors.text }}
      >
        myEvent
      </AppText>
    </View>
  );
}
