import { Image, Pressable, View } from 'react-native';
import { AppText } from '../ui';
import { Media } from '../../types/event';
import { colors, radius } from '../../styles/theme';

const GAP = 4;
const MAX_TILES = 4; // au-delà, la 4e case affiche « +N » (comme WhatsApp)

// Galerie d'un post, toute la largeur de la carte :
// 1 photo → grande image 16:9 · 2 → côte à côte · 3 → une grande à gauche, deux à droite · 4 → grille 2×2.
// Un appui sur une photo appelle onOpen(index) (ouverture en plein écran).
export default function PhotoGallery({
  media,
  onOpen,
}: {
  media: Media[];
  onOpen: (index: number) => void;
}) {
  const shown = media.slice(0, MAX_TILES);
  const hidden = media.length - shown.length;

  const tile = (index: number) => (
    <Pressable
      key={media[index].publicId}
      onPress={() => onOpen(index)}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Voir la photo ${index + 1} sur ${media.length}`}
      style={{ flex: 1 }}
    >
      <Image
        source={{ uri: media[index].url }}
        style={{ width: '100%', height: '100%', backgroundColor: colors.subtle }}
        resizeMode="cover"
      />
      {/* « +2 » sur la dernière case quand il y a plus de 4 photos (anciens posts) */}
      {index === MAX_TILES - 1 && hidden > 0 && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
          }}
        >
          <AppText variant="titleM" style={{ color: colors.white }}>
            +{hidden}
          </AppText>
        </View>
      )}
    </Pressable>
  );

  const frame = { borderRadius: radius.m, overflow: 'hidden' as const, gap: GAP };

  if (shown.length === 1) {
    return <View style={[frame, { aspectRatio: 16 / 9 }]}>{tile(0)}</View>;
  }
  if (shown.length === 2) {
    return (
      <View style={[frame, { flexDirection: 'row', aspectRatio: 2 }]}>
        {tile(0)}
        {tile(1)}
      </View>
    );
  }
  if (shown.length === 3) {
    return (
      <View style={[frame, { flexDirection: 'row', aspectRatio: 4 / 3 }]}>
        {tile(0)}
        <View style={{ flex: 1, gap: GAP }}>
          {tile(1)}
          {tile(2)}
        </View>
      </View>
    );
  }
  return (
    <View style={[frame, { aspectRatio: 1 }]}>
      <View style={{ flex: 1, flexDirection: 'row', gap: GAP }}>
        {tile(0)}
        {tile(1)}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: GAP }}>
        {tile(2)}
        {tile(3)}
      </View>
    </View>
  );
}
