import { View } from 'react-native';
import AppText from './AppText';
import Prune from './Prune';
import { colors, radius } from '../../styles/theme';

const MONTHS = [
  'JAN',
  'FÉV',
  'MAR',
  'AVR',
  'MAI',
  'JUIN',
  'JUIL',
  'AOÛT',
  'SEPT',
  'OCT',
  'NOV',
  'DÉC',
];

// Pastille date (mois + jour en Array). Style Rose doux ou Prune.
export default function DateBadge({
  date,
  variant = 'rose',
}: {
  date: string | Date;
  variant?: 'rose' | 'prune';
}) {
  const d = new Date(date);
  const inner = (
    <View style={{ width: 48, height: 52, alignItems: 'center', justifyContent: 'center' }}>
      <AppText
        variant="micro"
        style={{ color: variant === 'prune' ? colors.onPrune : colors.text }}
      >
        {MONTHS[d.getMonth()]}
      </AppText>
      <AppText
        variant="titleM"
        style={{ color: variant === 'prune' ? colors.rose : colors.text, marginTop: 1 }}
      >
        {String(d.getDate()).padStart(2, '0')}
      </AppText>
    </View>
  );
  return variant === 'prune' ? (
    <Prune rounded={radius.s}>{inner}</Prune>
  ) : (
    <View style={{ borderRadius: radius.s, backgroundColor: colors.roseSoft }}>{inner}</View>
  );
}
