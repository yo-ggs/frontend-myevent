import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { AppText, Avatar, Badge, Glass, Icon } from '../ui';
import { Publication } from '../../types/event';
import { formatLongDate, timeAgo } from '../../utils/eventFormat';
import { colors, radius } from '../../styles/theme';

// Publication de type "poll" (sondage) : question + options avec une barre proportionnelle aux votes.
// Tout le monde voit les pourcentages. canVote (invitation acceptée) : un appui sur une option vote,
// change le vote ou le retire. Sondage clos (closesAt passé) : plus cliquable, barres grises.
// Pourcentage = votes de l'option / nombre de votants (en choix multiple le total peut dépasser 100 %).
type Props = {
  publication: Publication;
  myId?: string;
  canVote?: boolean;
  onVote?: (optionIds: string[]) => void;
  canDelete?: boolean;
  onDelete?: () => void;
};

export const isPollClosed = (closesAt?: string) => !!closesAt && Date.parse(closesAt) <= Date.now();

const MAX_TIMER = 2_147_483_647; // un minuteur ne peut pas attendre plus (~24 jours)

// Redessine la carte toute seule à l'heure de clôture (badge « Clos », plus de vote).
// Au-delà de ~24 jours, pas de minuteur : la page aura été rechargée d'ici là.
function useCloseAt(closesAt?: string) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!closesAt) return;
    const delay = Date.parse(closesAt) - Date.now();
    if (delay <= 0 || delay > MAX_TIMER) return;
    const timer = setTimeout(() => setTick((t) => t + 1), delay + 50);
    return () => clearTimeout(timer); // on quitte l'écran ou le sondage est supprimé
  }, [closesAt]);
}

export default function PollCard({
  publication,
  myId,
  canVote,
  onVote,
  canDelete,
  onDelete,
}: Props) {
  useCloseAt(publication.poll?.closesAt);
  const poll = publication.poll;
  if (!poll) return null;
  const author = `${publication.author.firstname} ${publication.author.lastname}`;
  const closed = isPollClosed(poll.closesAt);
  const interactive = !!canVote && !closed && !!onVote;

  // Votants distincts, et les options que j'ai choisies
  const voters = new Set(poll.options.flatMap((o) => o.votes)).size;
  const mine = poll.options.filter((o) => !!myId && o.votes.includes(myId)).map((o) => o._id);

  // Choix unique : je vote / je change / je retire. Choix multiple : je coche / décoche.
  const choose = (optionId: string) => {
    if (!onVote) return;
    if (poll.multipleChoice) {
      onVote(mine.includes(optionId) ? mine.filter((id) => id !== optionId) : [...mine, optionId]);
    } else {
      onVote(mine.includes(optionId) ? [] : [optionId]);
    }
  };

  const openMenu = () =>
    Alert.alert('Ce sondage', undefined, [
      { text: 'Supprimer le sondage', style: 'destructive', onPress: onDelete },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const footer = [
    `${voters} ${poll.multipleChoice ? 'votant' : 'vote'}${voters > 1 ? 's' : ''}`,
    poll.multipleChoice ? 'plusieurs choix possibles' : 'un seul choix',
    closed ? 'clos' : poll.closesAt ? `clôture ${formatLongDate(poll.closesAt)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Glass rounded={radius.l} style={{ padding: 14, gap: 10 }}>
      {/* Auteur + « Sondage · il y a 2 h » + badge Clos + « ⋯ » (auteur ou organisateur) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar name={author} uri={publication.author.avatar?.url} size={32} />
        <View style={{ flex: 1 }}>
          <AppText variant="cardTitle" style={{ fontSize: 14 }}>
            {author}
          </AppText>
          <AppText variant="micro">Sondage · {timeAgo(publication.createdAt)}</AppText>
        </View>
        {closed && <Badge label="Clos" variant="neutral" />}
        {canDelete && onDelete && (
          <Pressable
            onPress={openMenu}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Options du sondage"
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.white,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Icon name="more" size={15} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      <AppText variant="cardTitle">{poll.question}</AppText>

      {poll.options.map((o) => {
        const pct = voters ? Math.round((o.votes.length / voters) * 100) : 0;
        const chosen = mine.includes(o._id);
        const accent = closed ? colors.textMuted : colors.rose;
        return (
          <Pressable
            key={o._id}
            onPress={() => choose(o._id)}
            disabled={!interactive}
            accessibilityRole={poll.multipleChoice ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: chosen, disabled: !interactive }}
            accessibilityLabel={`${o.label}, ${pct} %`}
            style={({ pressed }) => ({
              height: 40,
              borderRadius: radius.s,
              backgroundColor: colors.white,
              overflow: 'hidden',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: chosen && !closed ? colors.rose : colors.glassBorder,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            {/* Barre de remplissage */}
            <View
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${pct}%`,
                backgroundColor: closed ? colors.divider : colors.roseSoft,
              }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 10,
              }}
            >
              {/* Rond (choix unique) ou case (choix multiple), rempli quand c'est mon choix */}
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: poll.multipleChoice ? 5 : 9,
                  borderWidth: 1.5,
                  borderColor: chosen ? accent : colors.glassBorder,
                  backgroundColor: chosen ? accent : colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {chosen && <Icon name="check" size={10} color={colors.onRose} />}
              </View>
              <AppText variant="small" numberOfLines={1} style={{ flex: 1 }}>
                {o.label}
              </AppText>
              <AppText variant="small" style={{ color: colors.textSecondary }}>
                {pct} %
              </AppText>
            </View>
          </Pressable>
        );
      })}

      <AppText variant="micro">{footer}</AppText>
      {/* Pas encore participant : on explique pourquoi les options ne réagissent pas */}
      {!canVote && !closed && (
        <AppText variant="small" style={{ color: colors.textSecondary }}>
          Participe à l’événement pour voter.
        </AppText>
      )}
    </Glass>
  );
}
