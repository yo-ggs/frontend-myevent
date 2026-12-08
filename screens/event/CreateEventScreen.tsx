import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import DateTimePicker from '@react-native-community/datetimepicker';

import {
  AppText,
  Button,
  Chip,
  Field,
  Glass,
  Header,
  Icon,
  Screen,
  Segmented,
  Toggle,
} from '../../components/ui';
import { UserState } from '../../reducers/user';
import { colors, radius } from '../../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Les 5 valeurs de l'enum "type" du modèle Event
const TYPES = [
  { value: 'anniv', label: 'Anniv' },
  { value: 'mariage', label: 'Mariage' },
  { value: 'apero', label: 'Apéro' },
  { value: 'concert', label: 'Concert' },
  { value: 'autre', label: 'Autre' },
];

type Format = 'inPerson' | 'virtual';
type Visibility = 'public' | 'private';

// Écran 04a « Nouvel event »
export default function CreateEventScreen() {
  const navigation = useNavigation();
  const token = useSelector(
    (state: { user: UserState }) => state.user.value.token,
  );

  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<Date | null>(null); // la date choisie
  const [time, setTime] = useState<Date | null>(null); // l'heure choisie
  const [picker, setPicker] = useState<'date' | 'time' | null>(null); // sélecteur ouvert
  const [type, setType] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>('inPerson');
  const [place, setPlace] = useState(''); // adresse OU lien selon le format
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [showGuestList, setShowGuestList] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Choisir la photo de couverture dans la galerie
  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  // Réponse du sélecteur de date ou d'heure
  const onPick = (event: { type: string }, selected?: Date) => {
    const mode = picker;
    setPicker(null);
    if (event.type !== 'set' || !selected) return; // annulé
    if (mode === 'date') setDay(selected);
    else setTime(selected);
  };

  // Envoie la photo à /api/upload et renvoie l'objet media (url, publicId…)
  const uploadPhoto = async (asset: ImagePicker.ImagePickerAsset) => {
    const formData = new FormData();
    formData.append('file', {
      uri: asset.uri,
      name: 'cover.jpg',
      type: asset.mimeType ?? 'image/jpeg',
    } as any);
    formData.append('folder', 'events');
    const response = await fetch(`${BACKEND_URL}/api/upload`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    return data.result ? data.media : null;
  };

  const handleCreate = async () => {
    setError('');

    // 1. Vérifier les champs (dans l'ordre de l'écran)
    if (!title.trim()) return setError('Donne un nom à ton event.');
    if (!day || !time) return setError('Choisis une date et une heure.');
    const date = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      time.getHours(),
      time.getMinutes(),
    );
    if (date.getTime() <= Date.now())
      return setError('La date doit être dans le futur.');
    if (!type) return setError('Choisis un type d’event.');
    if (format === 'virtual' && !/^https?:\/\/\S+$/.test(place.trim())) {
      return setError('Ajoute un lien valide (https://…).');
    }
    if (format === 'inPerson' && !place.trim())
      return setError('Ajoute l’adresse du lieu.');

    setLoading(true);
    try {
      // 2. En personne : adresse → coordonnées [longitude, latitude]
      let location;
      if (format === 'inPerson') {
        const results = await Location.geocodeAsync(place.trim());
        if (results.length === 0)
          return setError('Adresse introuvable. Vérifie le lieu.');
        location = {
          address: place.trim(),
          type: 'Point',
          coordinates: [results[0].longitude, results[0].latitude],
        };
      }

      // 3. Photo (facultative) : envoyée en premier
      let coverImage;
      if (photo) {
        coverImage = await uploadPhoto(photo);
        if (!coverImage) return setError('La photo n’a pas pu être envoyée.');
      }

      // 4. Création de l'event
      const response = await fetch(`${BACKEND_URL}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          type,
          date,
          format,
          visibility,
          showGuestList,
          ...(location && { location }), // en personne uniquement
          ...(format === 'virtual' && { onlineUrl: place.trim() }), // virtuel uniquement
          ...(coverImage && { coverImage }),
        }),
      });
      const data = await response.json();

      if (!data.result) return setError(data.error ?? 'Création impossible.');

      // 5. Redirection vers la page de l'event créé
      navigation.navigate('MyEvent', { eventId: data.event._id });
    } catch {
      setError('Création impossible. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen withTabBar>
      <Header title='Nouvel event' />

      {/* Photo de couverture */}
      <Pressable
        onPress={choosePhoto}
        accessibilityRole='button'
        style={styles.cover}
      >
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.coverImage} />
        ) : (
          <View style={styles.row}>
            <Icon name='image' size={18} color={colors.textSecondary} />
            <AppText variant='small' style={{ color: colors.textSecondary }}>
              Photo de couverture
            </AppText>
          </View>
        )}
      </Pressable>

      {/* Nom */}
      <Field
        placeholder='Nom de l’event…'
        value={title}
        onChangeText={setTitle}
        actionIcon='edit'
      />

      {/* Date + heure */}
      <View style={styles.row}>
        <Pressable
          style={styles.half}
          onPress={() => setPicker('date')}
          accessibilityRole='button'
        >
          <Glass rounded={radius.l} style={styles.pickerField}>
            <Icon name='calendar' size={18} color={colors.textSecondary} />
            <AppText style={{ color: day ? colors.text : colors.textMuted }}>
              {day ? day.toLocaleDateString('fr-FR') : 'Date…'}
            </AppText>
          </Glass>
        </Pressable>
        <Pressable
          style={styles.half}
          onPress={() => setPicker('time')}
          accessibilityRole='button'
        >
          <Glass rounded={radius.l} style={styles.pickerField}>
            <Icon name='clock' size={18} color={colors.textSecondary} />
            <AppText style={{ color: time ? colors.text : colors.textMuted }}>
              {time
                ? time.toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Heure…'}
            </AppText>
          </Glass>
        </Pressable>
      </View>
      {picker && (
        <DateTimePicker
          mode={picker}
          value={(picker === 'date' ? day : time) ?? new Date()}
          minimumDate={picker === 'date' ? new Date() : undefined}
          is24Hour
          onChange={onPick}
        />
      )}

      {/* Type */}
      <AppText variant='label'>Type d’event</AppText>
      <View style={styles.chips}>
        {TYPES.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            active={type === t.value}
            onPress={() => setType(t.value)}
          />
        ))}
      </View>

      {/* Format + lieu ou lien */}
      <Segmented
        stretch
        options={[
          { value: 'inPerson', label: 'En personne' },
          { value: 'virtual', label: 'Virtuel' },
        ]}
        value={format}
        onChange={(value) => {
          setFormat(value as Format);
          setPlace(''); // une adresse n'est pas un lien, et inversement
        }}
      />
      <Field
        icon={format === 'inPerson' ? 'pin' : 'link'}
        placeholder={
          format === 'inPerson'
            ? 'Adresse du lieu'
            : 'Lien de l’event (https://…)'
        }
        value={place}
        onChangeText={setPlace}
        autoCapitalize={format === 'virtual' ? 'none' : 'sentences'}
        keyboardType={format === 'virtual' ? 'url' : 'default'}
      />

      {/* Public / Privé */}
      <View style={styles.row}>
        {(
          [
            {
              value: 'public',
              icon: 'unlock',
              label: 'Public',
              hint: 'Visible dans Explorer',
            },
            {
              value: 'private',
              icon: 'lock',
              label: 'Privé',
              hint: 'Sur invitation',
            },
          ] as const
        ).map((v) => {
          const active = visibility === v.value;
          return (
            <Pressable
              key={v.value}
              style={[
                styles.half,
                styles.visibility,
                active && styles.visibilityActive,
              ]}
              onPress={() => setVisibility(v.value)}
              accessibilityRole='button'
              accessibilityState={{ selected: active }}
            >
              <Icon
                name={v.icon}
                size={18}
                color={active ? colors.rose : colors.text}
              />
              <View>
                <AppText variant='cardTitle'>{v.label}</AppText>
                <AppText variant='micro'>{v.hint}</AppText>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Coorganisateur : prévu dans une prochaine user story */}
      <Pressable disabled accessibilityRole='button' style={styles.disabledRow}>
        <Glass rounded={radius.l} style={styles.optionRow}>
          <Icon name='users' size={18} color={colors.textSecondary} />
          <AppText style={{ flex: 1, color: colors.textSecondary }}>
            Ajouter un coorganisateur
          </AppText>
          <AppText variant='micro'>bientôt</AppText>
        </Glass>
      </Pressable>

      {/* Liste des invités */}
      <Glass rounded={radius.l} style={styles.optionRow}>
        <AppText variant='small' style={{ flex: 1 }}>
          Afficher la liste des invités
        </AppText>
        <Toggle value={showGuestList} onChange={setShowGuestList} />
      </Glass>

      {error !== '' && (
        <AppText variant='small' style={styles.error}>
          {error}
        </AppText>
      )}

      <Button
        label='Créer un événement'
        onPress={handleCreate}
        loading={loading}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  half: { flex: 1 },
  cover: {
    height: 110,
    borderRadius: radius.l,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverImage: { width: '100%', height: '100%' },
  pickerField: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  visibility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.l,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  visibilityActive: {
    borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
  },
  disabledRow: { opacity: 0.55 },
  optionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  error: { color: colors.rose, textAlign: 'center' },
});
