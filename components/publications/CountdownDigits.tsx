import { StyleSheet, View } from 'react-native';
import { AppText } from '../ui';
import { colors, radius, space } from '../../styles/theme';

export default function CountdownDigits({ target, now }: { target: number; now: number }) {
  if (!Number.isFinite(target)) return null;

  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  const cells = [
    { label: 'jours', value: Math.floor(seconds / 86400) },
    { label: 'heures', value: Math.floor(seconds / 3600) % 24 },
    { label: 'min', value: Math.floor(seconds / 60) % 60 },
    { label: 'sec', value: seconds % 60 },
  ];

  return (
    <View style={styles.row}>
      {cells.map(({ label, value }) => (
        <View key={label} style={styles.cell}>
          <AppText variant="titleM" numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
            {String(value).padStart(2, '0')}
          </AppText>
          <AppText variant="micro" style={styles.label}>{label}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  cell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    borderRadius: radius.s,
    paddingVertical: space.s,
    backgroundColor: colors.pruneCell,
  },
  value: { color: colors.onPrune, paddingHorizontal: space.xs },
  label: { color: colors.onPruneSecondary },
});
