import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import EditModal from '../event/EditModal';
import { AppText, Field, Glass, Icon } from '../ui';
import { Media, Publication } from '../../types/event';
import { apiRequest } from '../../utils/api';
import { uploadPhoto } from '../../utils/uploadPhoto';
import { colors, fonts, radius } from '../../styles/theme';

const MAX_PHOTOS = 4; // même limite que le backend

type Props = {
  eventId: string;
  token: string | null;
  publication?: Publication; // post à modifier (undefined = nouveau post)
  onClose: () => void;
  onSaved: () => void; // post publié ou modifié : la page de l'event se recharge
};

// Fenêtre « Nouveau post » (comme Sondage et Compte à rebours) : texte, photos (galerie du téléphone) et lien.
// Avec publication : mode modification (champs pré-remplis, PUT /publications/:id).
export default function CreatePostModal({ eventId, token, publication, onClose, onSaved }: Props) {
  const editing = publication;
  const [content, setContent] = useState(editing?.post?.content ?? '');
  const [keptMedia, setKeptMedia] = useState<Media[]>(editing?.post?.media ?? []); // photos déjà en ligne
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]); // nouvelles photos du téléphone
  const [url, setUrl] = useState(editing?.post?.url ?? '');
  const photoCount = keptMedia.length + photos.length;
  const [loading, setLoading] = useState(false);

  // Ouvre la galerie : plusieurs photos possibles, dans la limite de MAX_PHOTOS
  const pickPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photoCount,
      quality: 0.8,
    });
    if (!result.canceled)
      setPhotos([...photos, ...result.assets].slice(0, MAX_PHOTOS - keptMedia.length));
  };

  const removePhoto = (uri: string) => setPhotos(photos.filter((p) => p.uri !== uri));
  const removeKept = (publicId: string) =>
    setKeptMedia(keptMedia.filter((m) => m.publicId !== publicId));

  const publish = async () => {
    if (!content.trim() && photoCount === 0) {
      Alert.alert('Post vide', 'Écris un message ou ajoute au moins une photo.');
      return;
    }
    setLoading(true);
    try {
      // 1. Les photos partent d'abord sur Cloudinary (une par une), on récupère leurs { url, publicId }
      const media: Media[] = [];
      for (const photo of photos) {
        media.push(await uploadPhoto(photo.uri, 'publications', token));
      }
      // 2. Puis le post lui-même, avec le tableau media
      if (editing) {
        // Modification : photos gardées + nouvelles ; un lien vide retire le lien
        await apiRequest(`/publications/${editing._id}`, {
          token,
          method: 'PUT',
          body: {
            post: { content: content.trim(), url: url.trim(), media: [...keptMedia, ...media] },
          },
        });
      } else {
        await apiRequest(`/events/${eventId}/publications`, {
          token,
          method: 'POST',
          body: {
            kind: 'post',
            post: { content: content.trim(), url: url.trim() || undefined, media },
          },
        });
      }
      onSaved();
    } catch (e) {
      Alert.alert(
        editing ? 'Modification impossible' : 'Publication impossible',
        e instanceof Error ? e.message : 'Réessaie plus tard.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <EditModal
      visible
      title={editing ? 'Modifier le post' : 'Nouveau post'}
      saveLabel={editing ? 'Enregistrer' : 'Publier'}
      saving={loading}
      onClose={() => {
        if (!loading) onClose();
      }}
      onSave={publish}
    >
      <ScrollView
        style={{ maxHeight: 420 }}
        contentContainerStyle={{ gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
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
          Photos ({photoCount}/{MAX_PHOTOS})
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            ...keptMedia.map((m) => ({
              key: m.publicId,
              uri: m.url,
              remove: () => removeKept(m.publicId),
            })),
            ...photos.map((p) => ({ key: p.uri, uri: p.uri, remove: () => removePhoto(p.uri) })),
          ].map((p) => (
            <View key={p.key}>
              <Image
                source={{ uri: p.uri }}
                style={{ width: 96, height: 96, borderRadius: radius.s }}
              />
              <Pressable
                onPress={p.remove}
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
          {photoCount < MAX_PHOTOS && (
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
      </ScrollView>
    </EditModal>
  );
}
