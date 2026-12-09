import { useState } from 'react';
import { Alert, Image, Pressable, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { AppText, Button, Field, Glass, Header, Icon, Screen } from '../../components/ui';
import { Media } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest, BACKEND_URL } from '../../utils/api';
import { colors, fonts, radius } from '../../styles/theme';

const MAX_PHOTOS = 6; // même limite que le backend

// Envoie une photo à POST /api/upload (rangée dans le dossier Cloudinary "publications")
// et renvoie { url, publicId, ... }. expo/fetch est nécessaire pour envoyer un fichier du téléphone.
async function uploadPhoto(
  photo: ImagePicker.ImagePickerAsset,
  token: string | null,
): Promise<Media> {
  const formData = new FormData();
  formData.append('file', new File(photo.uri));
  formData.append('folder', 'publications');
  const response = await expoFetch(`${BACKEND_URL}/api/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.result)
    throw new Error(data?.error ?? `Envoi de la photo impossible (HTTP ${response.status}).`);
  return data.media;
}

// Formulaire de post : texte, photos (galerie du téléphone) et lien
export default function CreatePostScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'CreatePost'>>();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const [content, setContent] = useState('');
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  // Ouvre la galerie : plusieurs photos possibles, dans la limite de MAX_PHOTOS
  const pickPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
    });
    if (!result.canceled) setPhotos([...photos, ...result.assets].slice(0, MAX_PHOTOS));
  };

  const removePhoto = (uri: string) => setPhotos(photos.filter((p) => p.uri !== uri));

  const publish = async () => {
    if (!content.trim() && photos.length === 0) {
      Alert.alert('Post vide', 'Écris un message ou ajoute au moins une photo.');
      return;
    }
    setLoading(true);
    try {
      // 1. Les photos partent d'abord sur Cloudinary (une par une), on récupère leurs { url, publicId }
      const media: Media[] = [];
      for (const photo of photos) {
        media.push(await uploadPhoto(photo, token));
      }
      // 2. Puis le post lui-même, avec le tableau media
      await apiRequest(`/events/${params.eventId}/publications`, {
        token,
        method: 'POST',
        body: {
          kind: 'post',
          post: { content: content.trim(), url: url.trim() || undefined, media },
        },
      });
      // Retour au détail de l'event, qui se recharge tout seul et affiche le nouveau post
      navigation.goBack();
    } catch (e) {
      Alert.alert('Publication impossible', e instanceof Error ? e.message : 'Réessaie plus tard.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      gap={14}
      footer={
        <View style={{ padding: 20, paddingTop: 8 }}>
          <Button label="Publier" icon="send" loading={loading} onPress={publish} />
        </View>
      }
    >
      <Header title="Nouveau post" subtitle={params.eventTitle} />

      {/* Texte */}
      <Glass rounded={radius.l} style={{ padding: 14 }}>
        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder="Quoi de neuf pour l’event ?"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={1000}
          style={{
            minHeight: 120,
            textAlignVertical: 'top',
            fontFamily: fonts.body,
            fontSize: 15,
            color: colors.text,
          }}
        />
      </Glass>

      {/* Photos */}
      <AppText variant="label">
        Photos ({photos.length}/{MAX_PHOTOS})
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {photos.map((p) => (
          <View key={p.uri}>
            <Image
              source={{ uri: p.uri }}
              style={{ width: 96, height: 96, borderRadius: radius.s }}
            />
            <Pressable
              onPress={() => removePhoto(p.uri)}
              accessibilityRole="button"
              accessibilityLabel="Retirer la photo"
              hitSlop={8}
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: colors.solid,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="x" size={12} color={colors.white} />
            </Pressable>
          </View>
        ))}
        {photos.length < MAX_PHOTOS && (
          <Pressable
            onPress={pickPhotos}
            accessibilityRole="button"
            accessibilityLabel="Ajouter des photos"
          >
            <Glass
              rounded={radius.s}
              style={{
                width: 96,
                height: 96,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <Icon name="image" size={22} />
              <AppText variant="micro">Ajouter</AppText>
            </Glass>
          </Pressable>
        )}
      </View>

      {/* Lien */}
      <AppText variant="label">Lien (cagnotte, billetterie…)</AppText>
      <Field
        icon="link"
        placeholder="https://"
        value={url}
        onChangeText={setUrl}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </Screen>
  );
}
