import { ActivityIndicator, Pressable, View } from 'react-native';
import { AppText, Glass, Prune } from '../ui';
import { ParticipationStatus } from '../../types/event';
import { colors, radius } from '../../styles/theme';

// Petit interrupteur dessiné dans le bouton « Je participe » / « Je ne participe pas »
function MiniSwitch({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 34,
        height: 20,
        borderRadius: 10,
        padding: 2,
        justifyContent: 'center',
        alignItems: on ? 'flex-end' : 'flex-start',
        backgroundColor: on ? 'rgba(255,255,255,0.25)' : colors.subtle,
        borderWidth: on ? 0 : 1,
        borderColor: colors.glassBorder,
      }}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: on ? colors.rose : colors.white,
        }}
      />
    </View>
  );
}

type Props = {
  status: ParticipationStatus; // accepted = je participe ; declined (pas sûr) ou invited (pas répondu) = je ne participe pas
  onToggle: () => void;
  onLeave: () => void;
  busy?: boolean;
};

// Détail d'un event, côté participant (pas l'organisateur) :
// - interrupteur « Je participe » (prune) ↔ « Je ne participe pas » (clair), modifiable à tout moment
// - « Quitter l'événement » : ne plus en faire partie du tout
export default function ParticipationButtons({ status, onToggle, onLeave, busy }: Props) {
  const participates = status === 'accepted';
  const label = participates ? 'Je participe' : 'Je ne participe pas';

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        height: 40,
        paddingHorizontal: 14,
      }}
    >
      <AppText variant="button" style={{ color: participates ? colors.onPrune : colors.text }}>
        {label}
      </AppText>
      {busy ? (
        <ActivityIndicator size="small" color={participates ? colors.white : colors.rose} />
      ) : (
        <MiniSwitch on={participates} />
      )}
    </View>
  );

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
      <Pressable
        onPress={onToggle}
        disabled={busy}
        accessibilityRole="switch"
        accessibilityState={{ checked: participates, busy }}
        accessibilityLabel={label}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        {participates ? (
          <Prune rounded={radius.pill}>{content}</Prune>
        ) : (
          <Glass rounded={radius.pill}>{content}</Glass>
        )}
      </Pressable>

      <Pressable
        onPress={onLeave}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Quitter l’événement"
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <Glass rounded={radius.pill}>
          <View style={{ height: 40, paddingHorizontal: 16, justifyContent: 'center' }}>
            <AppText variant="button">Quitter l’événement</AppText>
          </View>
        </Glass>
      </Pressable>
    </View>
  );
}
