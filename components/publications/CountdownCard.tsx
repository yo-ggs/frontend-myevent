import { useEffect, useState } from 'react';
import { AppText, Prune } from '../ui';
import type { Publication } from '../../types/event';
import { colors, radius } from '../../styles/theme';
import CountdownDigits from './CountdownDigits';

export default function CountdownCard({ publication }: { publication: Publication }) {
  const target = Date.parse(publication.countdownTo ?? '');
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!Number.isFinite(target)) return;

    const currentTime = Date.now();
    setNow(currentTime);
    if (target <= currentTime) return;

    const timer = setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= target) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);

  if (!Number.isFinite(target)) return null;

  return (
    <Prune rounded={radius.l} style={{ padding: 16, gap: 12 }}>
      <AppText variant="label" style={{ color: colors.onPruneSecondary }}>
        Compte à rebours
      </AppText>
      {!!publication.countdownText && (
        <AppText variant="body" style={{ color: colors.onPrune }}>
          {publication.countdownText}
        </AppText>
      )}
      <CountdownDigits target={target} now={now} />
    </Prune>
  );
}
