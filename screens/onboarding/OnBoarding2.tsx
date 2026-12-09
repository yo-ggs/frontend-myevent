import { View } from 'react-native';
import MapView from 'react-native-maps';
import OnboardingSlide from '../../components/OnboardingSlide';
import { AppText, Chip, Icon } from '../../components/ui';
import { colors, radius } from '../../styles/theme';

// Zone affichée par la carte : centre de Lyon (Presqu'île, Saône et Rhône visibles)
const LYON = { latitude: 45.762, longitude: 4.84, latitudeDelta: 0.045, longitudeDelta: 0.045 };

// Repères d'events posés sur la carte (position en % de la carte)
const PINS = [
  { top: '20%', left: '60%', color: colors.rose },
  { top: '34%', left: '36%', color: colors.rose },
  { top: '50%', left: '57%', color: colors.solid },
  { top: '68%', left: '80%', color: colors.rose },
  { top: '74%', left: '24%', color: colors.rose },
] as const;

// 02b · Trouver un événement
export default function OnBoarding2({ width }: { width: number }) {
  return (
    <OnboardingSlide
      width={width}
      kicker="02 / Trouver un événement"
      title="Vos critères. Votre prochaine sortie."
      text="Trouvez un événement public selon vos envies : filtrez par date, distance ou catégorie, ou explorez directement la carte."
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

          {/* Barre de recherche (décorative) */}
          <View
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              right: 10,
              height: 40,
              borderRadius: radius.pill,
              backgroundColor: colors.white,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 14,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Icon name="search" size={16} color={colors.textSecondary} />
            <AppText variant="small" style={{ color: colors.textSecondary }}>
              Rechercher à Lyon
            </AppText>
          </View>

          {/* Repères */}
          {PINS.map((p, i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                top: p.top,
                left: p.left,
                width: 32,
                height: 32,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: colors.white,
                backgroundColor: p.color,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="music" size={14} color={colors.white} />
            </View>
          ))}

          {/* Bouton "ma position" (décoratif) */}
          <View
            style={{
              position: 'absolute',
              right: 10,
              bottom: 10,
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: colors.white,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Icon name="locate" size={16} />
          </View>
        </View>
      }
    >
      {/* Filtres, sous le texte comme sur la maquette */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Dates" active />
        <Chip label="Distance" />
        <Chip label="Catégories" active />
      </View>
    </OnboardingSlide>
  );
}
