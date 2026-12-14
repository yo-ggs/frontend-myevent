import { useEffect, useState } from 'react';
import { FlatList, Image, Modal, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon } from '../ui';
import { Media } from '../../types/event';
import { colors } from '../../styles/theme';

// Photos d'un post en plein écran : fond sombre, on glisse pour passer d'une photo à l'autre,
// « 2/4 » en haut, croix pour fermer. index = photo affichée à l'ouverture (null = fermé).
export default function PhotoViewer({
  media,
  index,
  onClose,
}: {
  media: Media[];
  index: number | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(index ?? 0);

  // À chaque ouverture, le compteur part de la photo touchée
  useEffect(() => {
    if (index !== null) setCurrent(index);
  }, [index]);

  return (
    <Modal
      visible={index !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {index !== null && (
          <FlatList
            data={media}
            keyExtractor={(m) => m.publicId}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={(e) =>
              setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item }) => (
              <Image
                source={{ uri: item.url }}
                style={{ width, height }}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
            )}
          />
        )}

        {/* Barre du haut : compteur et croix */}
        <View
          style={{
            position: 'absolute',
            top: insets.top + 8,
            left: 16,
            right: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <AppText variant="button" style={{ color: colors.white }}>
            {current + 1}/{media.length}
          </AppText>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Fermer la photo"
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
            }}
          >
            <Icon name="x" size={18} color={colors.white} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
