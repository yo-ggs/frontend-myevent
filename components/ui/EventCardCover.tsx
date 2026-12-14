import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../styles/theme';

export default function EventCardCover({
  url,
  dimmed = false,
}: {
  url?: string | null;
  dimmed?: boolean;
}) {
  const uri = url?.trim();
  if (!uri) return null;

  return (
  <View pointerEvents='none' style={StyleSheet.absoluteFill}>
    <Image
      source={{ uri: uri }}
      style={[styles.image, dimmed && styles.dimmed]}
      resizeMode='cover'
      accessible={false}
    />
    <LinearGradient
      colors={[
        colors.page,
        colors.page,
        'rgba(247,244,248,0.82)',
        'rgba(247,244,248,0.18)',
      ]}
      locations={[0, 0.26, 0.55, 1]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={StyleSheet.absoluteFill}
    />
  </View>
  );
}

const styles = StyleSheet.create({
  image: { position: 'absolute', top: 0, right: 0, width: '74%', height: '100%' },
  dimmed: { opacity: 0.42 },
});
