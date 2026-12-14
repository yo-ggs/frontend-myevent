import { ActivityIndicator, Pressable, View } from 'react-native';
import { AppText, Glass, Prune } from '../ui';
import { ParticipationStatus } from '../../types/event';
import { colors, radius } from '../../styles/theme';

// Petit interrupteur dessiné dans le bouton « Je participe » / « Je ne participe pas »
function MiniSwitch({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 30,
        height: 18,
        borderRadius: 9,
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
          width: 14,
          height: 14,
          borderRadius: 7,
          backgroundColor: on ? colors.rose : colors.white,
        }}
      />
    </View>
  );
}

type Props = {
  status: ParticipationStatus; // accepted = je participe ; declined (pas sûr) ou invited (pas répondu) = je ne participe pas
  onToggle?: () => void; // absent : pas d'interrupteur (organisateur, coorganisateur)
  onLeave?: () => void;
  busy?: boolean;
};

// Détail d'un event :
// - interrupteur « Je participe » (prune) ↔ « Je ne participe pas » (clair), invités seulement
// - « Quitter l'événement » : ne plus en faire partie du tout
export default function ParticipationButtons({ status, onToggle, onLeave, busy }: Props) {
  const participates = status === 'accepted';
  const label = participates ? 'Je participe' : 'Je ne participe pas';

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 40,
        paddingHorizontal: 10,
      }}
    >
      <AppText
        variant="button"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={{ flexShrink: 1, color: participates ? colors.onPrune : colors.text }}
      >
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
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {onToggle && (
        <Pressable
          onPress={onToggle}
          disabled={busy}
          accessibilityRole="switch"
          accessibilityState={{ checked: participates, busy }}
          accessibilityLabel={label}
          style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}
        >
          {participates ? (
            <Prune rounded={radius.pill}>{content}</Prune>
          ) : (
            <Glass rounded={radius.pill}>{content}</Glass>
          )}
        </Pressable>
      )}

      {onLeave && (
        <Pressable
          onPress={onLeave}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Quitter l’événement"
          style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}
        >
          <Glass rounded={radius.pill}>
            <View
              style={{
                height: 40,
                paddingHorizontal: 10,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <AppText variant="button" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                Quitter l’événement
              </AppText>
            </View>
          </Glass>
        </Pressable>
      )}
    </View>
  );
}
