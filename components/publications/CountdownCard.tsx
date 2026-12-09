import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AppText, Prune } from '../ui';
import { Publication } from '../../types/event';
import { colors, radius } from '../../styles/theme';

// Calcule jours / heures / minutes restants jusqu'à une date
const remaining = (iso: string) => {
  const ms = Math.max(0, new Date(iso).getTime() - Date.now());
  return {
    days: Math.floor(ms / 86400000),
    hours: Math.floor((ms / 3600000) % 24),
    minutes: Math.floor((ms / 60000) % 60),
  };
};

// Publication de type "countdown" : compte à rebours jusqu'à countdownTo, mis à jour chaque minute
export default function CountdownCard({ publication }: { publication: Publication }) {
  const target = publication.countdownTo;
  const [left, setLeft] = useState(() => remaining(target ?? new Date().toISOString()));

  useEffect(() => {
    if (!target) return;
    const timer = setInterval(() => setLeft(remaining(target)), 60000);
    return () => clearInterval(timer); // arrête le minuteur quand la carte disparaît
  }, [target]);

  if (!target) return null;
  const cells = [
    [left.days, 'jours'],
    [left.hours, 'heures'],
    [left.minutes, 'min'],
  ] as const;

  return (
    <Prune rounded={radius.l} style={{ padding: 16, gap: 12 }}>
      <AppText variant="label" style={{ color: colors.onPruneSecondary }}>
        Compte à rebours
      </AppText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {cells.map(([value, label]) => (
          <View
            key={label}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 10,
              borderRadius: radius.s,
              backgroundColor: colors.pruneCell,
            }}
          >
            <AppText variant="number" style={{ color: colors.rose }}>
              {String(value).padStart(2, '0')}
            </AppText>
            <AppText variant="micro" style={{ color: colors.onPruneSecondary }}>
              {label}
            </AppText>
          </View>
        ))}
      </View>
    </Prune>
  );
}
