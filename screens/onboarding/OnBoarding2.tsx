import { View } from 'react-native';
import MapView from 'react-native-maps';
import OnboardingSlide from '../../components/OnboardingSlide';
import { MyPosition, PinDrop, darkPanel } from '../../components/explore/ExploreMap';
import { AppText, Chip, DateBadge, Icon } from '../../components/ui';
import { colors, radius } from '../../styles/theme';

// Zone affichée par la carte : centre de Lyon (Presqu'île, Saône et Rhône visibles)
const LYON = { latitude: 45.762, longitude: 4.84, latitudeDelta: 0.045, longitudeDelta: 0.045 };

// Repères d'events (position en % de la carte) ; le 3e est l'event choisi (prune), comme dans l'app
const PINS = [
  { top: '22%', left: '58%' },
  { top: '34%', left: '30%' },
  { top: '42%', left: '52%', selected: true },
  { top: '56%', left: '76%' },
  { top: '60%', left: '18%' },
] as const;

// Page 3 · Trouver un événement (maquette 02b)
export default function OnBoarding2({ width }: { width: number }) {
  return (
    <OnboardingSlide
      width={width}
      kicker="03 / Trouver un événement"
      title="Tes envies. Ta prochaine sortie."
      text="Trouve un événement : filtre par date, type ou ville, ou explore la carte autour de toi."
      visual={
        <View
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            borderRadius: radius.xl,
            overflow: 'hidden',
          }}
        >
          {/* Vraie carte, figée : pointerEvents="none" laisse passer le glissement du doigt vers l'onboarding */}
          <MapView
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            initialRegion={LYON}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            pointerEvents="none"
          />

          {/* Barre du haut, comme sur la carte Explorer : chevron + critères de recherche */}
          <View
            style={[
              darkPanel,
              {
                position: 'absolute',
                top: 10,
                left: 10,
                right: 10,
                height: 40,
                borderRadius: radius.pill,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 14,
              },
            ]}
          >
            <Icon name="back" size={16} color={colors.white} />
            <AppText variant="small" style={{ color: colors.white }}>
              Lyon · Concert · Ce soir
            </AppText>
          </View>

          {/* Repères : les mêmes gouttes que sur la carte Explorer */}
          {PINS.map((p, i) => (
            <View key={i} style={{ position: 'absolute', top: p.top, left: p.left }}>
              <PinDrop selected={'selected' in p} />
            </View>
          ))}

          {/* Ma position : la pilule « Moi » de la carte Explorer */}
          <View style={{ position: 'absolute', top: '46%', left: '34%' }}>
            <MyPosition />
          </View>

          {/* Fiche de l'event choisi, comme en bas de la carte Explorer */}
          <View
            style={[
              darkPanel,
              {
                position: 'absolute',
                left: 10,
                right: 10,
                bottom: 10,
                padding: 10,
                borderRadius: radius.l,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              },
            ]}
          >
            <DateBadge date="2026-06-14" variant="prune" />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="cardTitle" numberOfLines={1} style={{ color: colors.white }}>
                Rooftop d’hiver
              </AppText>
              <AppText variant="micro" numberOfLines={1} style={{ color: colors.onPruneSecondary }}>
                Soirée · 1,2 km · 18 participants
              </AppText>
            </View>
          </View>
        </View>
      }
    >
      {/* Filtres, sous le texte comme sur la maquette */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Dates" active />
        <Chip label="Ville" />
        <Chip label="Type" active />
      </View>
    </OnboardingSlide>
  );
}
