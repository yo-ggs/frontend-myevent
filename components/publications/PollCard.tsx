import { View } from 'react-native';
import { AppText, Glass } from '../ui';
import { Publication } from '../../types/event';
import { timeAgo } from '../../utils/eventFormat';
import { colors, radius } from '../../styles/theme';

// Publication de type "poll" (sondage) : question + options avec une barre proportionnelle aux votes
export default function PollCard({ publication }: { publication: Publication }) {
  const poll = publication.poll;
  if (!poll) return null;
  const total = poll.options.reduce((sum, o) => sum + o.votes.length, 0);

  return (
    <Glass rounded={radius.l} style={{ padding: 14, gap: 10 }}>
      <AppText variant="label">Sondage · {timeAgo(publication.createdAt)}</AppText>
      <AppText variant="cardTitle">{poll.question}</AppText>

      {poll.options.map((o) => {
        const pct = total ? Math.round((o.votes.length / total) * 100) : 0;
        return (
          <View
            key={o._id}
            style={{
              height: 40,
              borderRadius: radius.s,
              backgroundColor: colors.white,
              overflow: 'hidden',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            {/* Barre de remplissage */}
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${pct}%`,
                backgroundColor: colors.roseSoft,
              }}
            />
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
              }}
            >
              <AppText variant="small">{o.label}</AppText>
              <AppText variant="small" style={{ color: colors.textSecondary }}>
                {pct} %
              </AppText>
            </View>
          </View>
        );
      })}

      <AppText variant="micro">
        {total} vote{total > 1 ? 's' : ''}
        {poll.multipleChoice ? ' · plusieurs choix possibles' : ''}
      </AppText>
    </Glass>
  );
}
