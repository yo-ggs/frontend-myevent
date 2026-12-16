import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import DateTimePickerModal from 'react-native-modal-datetime-picker';

import {
  AiHighlight,
  AppText,
  Button,
  Chip,
  Explosion,
  Field,
  Glass,
  Header,
  Icon,
  Screen,
  Segmented,
  Wave,
} from '../../components/ui';
import VisibilityOption from '../../components/event/VisibilityOption';
import CoachMarks, { CoachStep, CoachTarget } from '../../components/CoachMarks';
import EventAssistantPanel, {
  AskedField,
  EventDraft,
  PlaceChoice,
} from '../../components/event/EventAssistantPanel';
import { UserState } from '../../reducers/user';
import type { AddressSuggestion } from '../../utils/addressSearch';
import { useAddressSuggestions } from '../../utils/useAddressSuggestions';
import { TITLE_MAX } from '../../utils/eventFormat';
import { colors, fonts, radius, COVER_RATIO } from '../../styles/theme';

import { BACKEND_URL } from '../../utils/api';

// Les 5 valeurs de l'enum "type" du modèle Event
// « Personnaliser » (valeur « autre ») en premier : il ouvre la fenêtre « Nouveau type »
const TYPES = [
  { value: 'autre', label: 'Personnaliser' },
  { value: 'anniv', label: 'Anniversaire' },
  { value: 'mariage', label: 'Mariage' },
  { value: 'apero', label: 'Apéro' },
  { value: 'concert', label: 'Concert' },
];

// Les champs que l'assistant IA peut remplir (bordure rose + vague, jusqu'à une modification à la main)
type AiField =
  | 'title'
  | 'description'
  | 'day'
  | 'time'
  | 'type'
  | 'format'
  | 'place'
  | 'visibility'
  | 'photo';
const CUSTOM_TYPE_MAX = 30; // longueur max d'un type « Autre » (fenêtre « Nouveau type »)
const DESCRIPTION_MAX = 1000; // comme le backend

// La date de l'event : le jour choisi + l'heure choisie
function combineDayTime(day: Date, time: Date) {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
  );
}

type Format = 'inPerson' | 'virtual';
type Visibility = 'public' | 'private';

// Écran 04a « Nouvel event ». Ouvert par-dessus les onglets (onglet « Créer », bouton de l'accueil) :
// il repart vide à chaque ouverture, et quitter un formulaire commencé demande confirmation.
// Bulles d'aide de la 1re visite du formulaire de création (components/CoachMarks)
const createTips: CoachStep[] = [
  {
    target: 'create.ai',
    title: 'Laisse l’IA remplir',
    text: 'Appuie sur IA et décris ton event à voix haute : les champs se remplissent tout seuls.',
  },
  {
    target: 'create.cover',
    title: 'Ajoute une couverture',
    text: 'Choisis une photo pour ton event.',
  },
  {
    title: 'Remplis les infos',
    text: 'Nom, type, date, lieu, puis public ou privé. Enfin, appuie sur « Créer un événement » en bas.',
  },
];

export default function CreateEventScreen() {
  const navigation = useNavigation();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const insets = useSafeAreaInsets();

  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState(''); // facultative
  const [day, setDay] = useState<Date | null>(null); // la date choisie
  const [time, setTime] = useState<Date | null>(null); // l'heure choisie
  const [picker, setPicker] = useState<'date' | 'time' | null>(null); // sélecteur ouvert
  const [type, setType] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>('inPerson');
  const [place, setPlace] = useState(''); // adresse OU lien selon le format
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [error, setError] = useState('');
  // true après un premier appui sur « Créer » (bordures prune sur les champs vides)
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pickerValue, setPickerValue] = useState(new Date()); // valeur affichée à l'ouverture
  const [addressChosen, setAddressChosen] = useState(false); // une suggestion a été choisie
  const [freePlaceChosen, setFreePlaceChosen] = useState(false); // « Utiliser ce texte » choisi (lieu libre)
  const [createdId, setCreatedId] = useState(''); // event créé : explosion, puis sa page
  const [createdTitle, setCreatedTitle] = useState(''); // son nom, affiché sous le logo
  const [customType, setCustomType] = useState(''); // précision quand le type est « Autre »
  const [typeModalOpen, setTypeModalOpen] = useState(false); // fenêtre « Nouveau type » ouverte
  const [draftType, setDraftType] = useState(''); // texte tapé dans la fenêtre
  const [assistantOpen, setAssistantOpen] = useState(false); // panneau de l'assistant IA ouvert
  // Dernier lieu choisi dans la liste : l'assistant IA, s'il attend ce choix, reprend la conversation
  const [placeChoice, setPlaceChoice] = useState<PlaceChoice | null>(null);
  const [drawingCover, setDrawingCover] = useState(false); // l'IA dessine la photo de couverture
  // Champs remplis par l'IA → numéro de son passage (un nouveau numéro rejoue la vague)
  const [aiFilled, setAiFilled] = useState<Partial<Record<AiField, number>>>({});

  // Le formulaire défile jusqu'au champ dont parle l'IA : la position (y) de chaque bloc, mesurée
  // à l'affichage (onLayout). Elle change quand un bloc au-dessus grandit (description, liste).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Partial<Record<AskedField, number>>>({});
  const remember = (field: AskedField) => (e: LayoutChangeEvent) => {
    positions.current[field] = e.nativeEvent.layout.y;
  };
  // Un peu plus tard : le champ que l'IA vient de remplir a peut-être changé de taille
  const showField = (field: AskedField) =>
    setTimeout(() => {
      if (field === 'create') return scrollRef.current?.scrollToEnd({ animated: true });
      const y = field === 'photo' ? 0 : positions.current[field];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }, 300);

  // Un champ modifié à la main n'est plus « rempli par l'IA »
  const unmarkAi = (...fields: AiField[]) =>
    setAiFilled((current) => {
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      return next;
    });

  // Formulaire commencé : quitter demande confirmation (et efface tout)
  const started =
    !!photo ||
    !!title.trim() ||
    !!description.trim() ||
    !!day ||
    !!time ||
    !!type ||
    !!place.trim() ||
    format !== 'inPerson' ||
    visibility !== 'private';

  // Retour (flèche, bouton Android, onglet de la barre) : fenêtre « Quitter la création ? »
  useEffect(() => {
    return navigation.addListener('beforeRemove', (e) => {
      if (!started) return;
      e.preventDefault();
      Alert.alert('Quitter la création ?', 'Ce que tu as rempli sera effacé.', [
        { text: 'Continuer', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: () => navigation.dispatch(e.data.action),
        },
      ]);
    });
  }, [navigation, started]);

  // Le balayage iPhone ne peut pas afficher la fenêtre : il est coupé quand le formulaire est commencé
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !started });
  }, [navigation, started]);

  const { suggestions, searched } = useAddressSuggestions(
    place, format === 'inPerson' && !addressChosen && !freePlaceChosen,
  );

  // La liste s'ouvre après la recherche, même sans adresse trouvée : « Lieu libre » est toujours proposé
  const showList = searched;

  // Choix d'une suggestion : remplit le champ et ferme la liste
  const chooseAddress = (suggestion: AddressSuggestion) => {
    unmarkAi('place');
    setPlace(suggestion.label);
    setAddressChosen(true);
    setFreePlaceChosen(false);
    setPlaceChoice({ text: suggestion.label, free: false, at: Date.now() });
  };

  // « Utiliser ce texte » : on garde le texte tapé comme lieu libre (« Chez Tati ») et on ferme la liste
  const chooseFreePlace = () => {
    unmarkAi('place');
    setFreePlaceChosen(true);
    setPlaceChoice({ text: place.trim(), free: true, at: Date.now() });
  };

  // Choisir la photo de couverture dans la galerie (sans recadrage forcé)
  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled) {
      unmarkAi('photo');
      setPhoto(result.assets[0]);
    }
  };

  // Photo dessinée par l'IA : un fichier du téléphone, envoyé comme une photo de la galerie
  const applyCover = (uri: string) => {
    setPhoto({ uri, width: 0, height: 0, mimeType: 'image/jpeg' });
    setAiFilled((current) => ({ ...current, photo: Date.now() }));
  };

  // Ouvre le sélecteur sur la valeur déjà choisie, sinon sur maintenant
  const openPicker = (mode: 'date' | 'time') => {
    setPickerValue((mode === 'date' ? day : time) ?? new Date());
    setPicker(mode);
  };

  // « Valider » : enregistre la valeur affichée (même si on n'a rien changé)
  const onConfirm = (selected: Date) => {
    unmarkAi(picker === 'date' ? 'day' : 'time');
    if (picker === 'date') setDay(selected);
    else setTime(selected);
    setPicker(null);
  };

  // Sur place : adresse choisie dans les suggestions (→ carte) ou lieu en texte libre (« Chez moi »)
  const placeField = format === 'virtual' ? 'onlineUrl' : addressChosen ? 'address' : 'place';

  // Sur place, un lieu compte seulement une fois choisi (adresse de la liste ou « Utiliser … ») :
  // un texte encore à choisir n'est pas envoyé à l'IA
  const placeReady = format === 'virtual' || addressChosen || freePlaceChosen;

  // Ce qui est déjà rempli, envoyé à l'assistant IA (mêmes noms de champs que POST /events)
  const assistantForm: EventDraft = {
    format,
    visibility,
    ...(title.trim() && { title: title.trim() }),
    ...(description.trim() && { description: description.trim() }),
    ...(type &&
      (type !== 'autre' || customType.trim()) && {
        type: type === 'autre' ? customType.trim() : type,
      }),
    ...(day && time && { date: combineDayTime(day, time).toISOString() }),
    ...(placeReady && place.trim() && { [placeField]: place.trim() }),
    hasPhoto: !!photo,
  };

  // L'assistant IA renvoie le brouillon complet (draft) : on remplit les champs avec.
  // Les champs absents du brouillon ne changent pas. Ceux qui changent sont marqués « rempli par l'IA ».
  // Renvoie true quand le lieu est à choisir dans la liste : l'assistant attend ce choix.
  const applyDraft = (draft: EventDraft) => {
    const filled: AiField[] = [];

    if (draft.title && draft.title.slice(0, TITLE_MAX) !== title) {
      setTitle(draft.title.slice(0, TITLE_MAX));
      filled.push('title');
    }
    if (draft.description && draft.description.slice(0, DESCRIPTION_MAX) !== description) {
      setDescription(draft.description.slice(0, DESCRIPTION_MAX));
      filled.push('description');
    }
    if (draft.date && !Number.isNaN(Date.parse(draft.date))) {
      const date = new Date(draft.date);
      if (day?.toDateString() !== date.toDateString()) {
        setDay(date);
        filled.push('day');
      }
      if (time?.getHours() !== date.getHours() || time?.getMinutes() !== date.getMinutes()) {
        setTime(date);
        filled.push('time');
      }
    }
    if (draft.type) {
      // Un type hors de la liste (« Baptême ») devient « Personnaliser », avec ce texte
      const known = TYPES.some((t) => t.value === draft.type && t.value !== 'autre');
      const nextType = known ? draft.type : 'autre';
      const nextCustom = known ? customType : draft.type.slice(0, CUSTOM_TYPE_MAX);
      if (nextType !== type || nextCustom !== customType) {
        setType(nextType);
        setCustomType(nextCustom);
        filled.push('type');
      }
    }
    const nextFormat = draft.format ?? format;
    if (nextFormat !== format) {
      setFormat(nextFormat);
      filled.push('format');
    }
    // Le lieu : lien (en ligne), adresse trouvée (→ carte), ou ce que l'utilisateur a dit
    // (« Le Perchoir Paris », « Chez moi ») : la liste des adresses s'ouvre et il choisit.
    // Moins de 3 lettres : pas de recherche possible, le texte est gardé comme lieu libre.
    const nextPlace =
      nextFormat === 'virtual'
        ? draft.onlineUrl && { text: draft.onlineUrl, address: false, choose: false }
        : draft.address
          ? { text: draft.address, address: true, choose: false }
          : draft.place && {
              text: draft.place,
              address: false,
              choose: draft.place.trim().length >= 3,
            };
    let chooseInList = false;
    if (nextPlace) {
      const changed = nextPlace.text !== place || nextPlace.address !== addressChosen;
      if (changed) {
        filled.push('place');
        setPlace(nextPlace.text);
        setAddressChosen(nextPlace.address);
        setFreePlaceChosen(!nextPlace.address && !nextPlace.choose && nextFormat !== 'virtual');
      }
      // Le même texte, pas encore choisi : la liste reste ouverte et on attend toujours le choix
      chooseInList = nextPlace.choose && (changed || !freePlaceChosen);
    } else if (nextFormat !== format) {
      setPlace(''); // une adresse n'est pas un lien, et inversement
      setAddressChosen(false);
      setFreePlaceChosen(false);
    }
    if (draft.visibility && draft.visibility !== visibility) {
      setVisibility(draft.visibility);
      filled.push('visibility');
    }

    const round = Date.now(); // même numéro pour tous les champs de ce passage
    setAiFilled((current) => ({
      ...current,
      ...Object.fromEntries(filled.map((field) => [field, round])),
    }));
    return chooseInList;
  };

  const handleCreate = async () => {
    setError('');
    setSubmitted(true); // à partir de là, les champs obligatoires vides ont une bordure prune

    // 1. Vérifier les champs (dans l'ordre de l'écran)
    if (!title.trim()) return setError('Donne un nom à ton event.');
    if (!day || !time) return setError('Choisis une date et une heure.');
    const date = combineDayTime(day, time);
    if (date.getTime() <= Date.now()) return setError('La date doit être dans le futur.');
    if (format === 'virtual' && !/^https?:\/\/\S+$/.test(place.trim())) {
      return setError('Ajoute un lien valide (https://…).');
    }
    if (format === 'inPerson' && !place.trim()) return setError('Ajoute l’adresse ou le lieu.');
    if (!type) return setError('Choisis un type d’event.');
    if (type === 'autre' && !customType.trim()) return setError('Précise le type d’event.');

    if (!BACKEND_URL?.trim()) return setError('Adresse du backend manquante.');
    if (!token) return setError('Connecte-toi pour créer un événement.');

    setLoading(true);
    try {
      // Le backend géocode l’adresse et envoie la couverture à Cloudinary.
      const formData = new FormData();
      formData.append('title', title.trim());
      if (description.trim()) formData.append('description', description.trim());
      formData.append('type', type === 'autre' ? customType.trim() : type);
      formData.append('date', date.toISOString());
      formData.append('format', format);
      formData.append('visibility', visibility);
      // liste des invités visible par défaut (réglable ensuite dans « Modifier l'event »)
      formData.append('showGuestList', 'true');
      formData.append(placeField, place.trim());

      if (photo) {
        formData.append('coverImage', new File(photo.uri));
      }

      const response = await fetch(`${BACKEND_URL}/events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.result) {
        return setError(data?.error ?? `Création impossible (HTTP ${response.status}).`);
      }

      // 5. Formulaire vidé (pas de fenêtre « Quitter ? » en partant), puis page de l'event créé.
      //    On affiche d'abord l'explosion de confettis : la navigation se fait à la fin (voir <Explosion />).
      resetForm();
      setCreatedTitle(data.event.title);
      setCreatedId(data.event._id);
    } catch {
      setError('Création impossible. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  // « Autre » : ouvre la fenêtre, pré-remplie avec le type déjà créé
  const openTypeModal = () => {
    setDraftType(customType);
    setTypeModalOpen(true);
  };

  // « Créer le type » : enregistre le texte et sélectionne « Autre »
  const confirmType = () => {
    if (!draftType.trim()) return;
    unmarkAi('type');
    setCustomType(draftType.trim());
    setType('autre');
    setTypeModalOpen(false);
  };

  // « Annuler » : ferme sans rien changer
  const cancelType = () => setTypeModalOpen(false);

  // Remet le formulaire à zéro (après une création réussie)
  function resetForm() {
    setSubmitted(false);
    setPhoto(null);
    setTitle('');
    setDescription('');
    setDay(null);
    setTime(null);
    setPicker(null);
    setType(null);
    setCustomType('');
    setFormat('inPerson');
    setPlace('');
    setVisibility('private');
    setError('');
    setAddressChosen(false);
    setFreePlaceChosen(false);
    setAssistantOpen(false);
    setAiFilled({});
    setPlaceChoice(null);
    setDrawingCover(false);
  }

  // Champs obligatoires encore vides après un appui sur « Créer » : bordure rouge
  // (elle disparaît dès que le champ est rempli)
  const missing = {
    title: submitted && !title.trim(),
    day: submitted && !day,
    time: submitted && !time,
    type: submitted && (!type || (type === 'autre' && !customType.trim())),
    place: submitted && !place.trim(),
  };

  return (
    <Screen
      scrollRef={scrollRef}
      // En bas du formulaire : « Créer » reste au-dessus de la barre d'accueil de l'iPhone
      style={!assistantOpen && { paddingBottom: insets.bottom + 24 }}
      // Pas de barre d'onglets : la création est un écran de passage (flèche retour).
      // Panneau ouvert : il est sous le formulaire, et le formulaire défile au-dessus.
      footer={
        assistantOpen && (
          <EventAssistantPanel
            form={assistantForm}
            onDraft={applyDraft}
            placeChoice={placeChoice}
            onDrawing={setDrawingCover}
            onCover={applyCover}
            onAsk={showField}
            onClose={() => setAssistantOpen(false)}
          />
        )
      }
    >
      <Header
        title='Nouvel event'
        right={
          // Assistant IA : on parle, et les champs se remplissent
          <CoachTarget id='create.ai'>
            <Pressable
              onPress={() => setAssistantOpen(!assistantOpen)}
              accessibilityRole='button'
              accessibilityLabel={assistantOpen ? 'Fermer l’organisateur IA' : 'Remplir avec l’IA'}
              style={({ pressed }) => [styles.aiButton, pressed && { opacity: 0.8 }]}
            >
              {/* Fermé : une vague passe en boucle pour attirer l'œil */}
              {!assistantOpen && (
                <Wave loop rounded={radius.pill} color='rgba(255,255,255,0.6)' duration={1600} />
              )}
              <Icon name='sparkle' size={20} color={colors.onRose} />
              <AppText variant='button' style={{ color: colors.onRose }}>
                IA
              </AppText>
            </Pressable>
          </CoachTarget>
        }
      />

      {/* Photo de couverture : même format que sur la page de l'event.
          L'IA peut la dessiner : une vague passe pendant le dessin, puis bordure rose. */}
      <CoachTarget id='create.cover'>
        <AiHighlight on={!!aiFilled.photo} waveKey={aiFilled.photo}>
          <Pressable
            onPress={choosePhoto}
            disabled={drawingCover}
            accessibilityRole='button'
            accessibilityLabel='Photo de couverture'
            style={[styles.cover, photo ? styles.coverWithPhoto : styles.coverEmpty]}
          >
            {photo ? (
              <Image source={{ uri: photo.uri }} style={styles.coverImage} resizeMode='cover' />
            ) : (
              <View style={styles.row}>
                <Icon
                  name={drawingCover ? 'sparkle' : 'image'}
                  size={18}
                  color={colors.textSecondary}
                />
                <AppText variant='small' style={{ color: colors.textSecondary }}>
                  {drawingCover ? 'L’IA dessine ta photo…' : 'Photo de couverture'}
                </AppText>
              </View>
            )}
            {drawingCover && <Wave loop />}
          </Pressable>
        </AiHighlight>
      </CoachTarget>

      {/* Nom */}
      <View onLayout={remember('title')}>
        <AiHighlight on={!!aiFilled.title} waveKey={aiFilled.title}>
          <Field
            placeholder='Nom de l’event…'
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              unmarkAi('title');
            }}
            maxLength={TITLE_MAX} // 32 caractères : le titre tient sur 2 lignes de 16
            actionIcon='edit'
            containerStyle={missing.title && styles.missing}
          />
        </AiHighlight>
      </View>

      {/* Date + heure */}
      <View onLayout={remember('date')} style={styles.row}>
        <Pressable style={styles.half} onPress={() => openPicker('date')} accessibilityRole='button'>
          <AiHighlight on={!!aiFilled.day} waveKey={aiFilled.day}>
            <Glass rounded={radius.l} style={[styles.pickerField, missing.day && styles.missing]}>
              <Icon name='calendar' size={18} color={colors.textSecondary} />
              <AppText style={{ color: day ? colors.text : colors.textMuted }}>
                {day ? day.toLocaleDateString('fr-FR') : 'Date…'}
              </AppText>
            </Glass>
          </AiHighlight>
        </Pressable>
        <Pressable style={styles.half} onPress={() => openPicker('time')} accessibilityRole='button'>
          <AiHighlight on={!!aiFilled.time} waveKey={aiFilled.time}>
            <Glass rounded={radius.l} style={[styles.pickerField, missing.time && styles.missing]}>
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
          </AiHighlight>
        </Pressable>
      </View>
      {picker && (
        <DateTimePickerModal
          isVisible
          mode={picker}
          date={pickerValue}
          minimumDate={picker === 'date' ? new Date() : undefined}
          display={Platform.OS === 'ios' ? (picker === 'date' ? 'inline' : 'spinner') : 'default'}
          locale='fr-FR'
          is24Hour
          themeVariant='light'
          isDarkModeEnabled={false}
          accentColor={colors.rose}
          confirmTextIOS='Valider'
          cancelTextIOS='Annuler'
          onConfirm={onConfirm}
          onCancel={() => setPicker(null)}
        />
      )}

      {/* Format + lieu ou lien (onLayout : l'IA peut y faire défiler l'écran) */}
      <View onLayout={remember('place')} style={styles.section}>
        <AiHighlight on={!!aiFilled.format} waveKey={aiFilled.format} rounded={radius.pill}>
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
              unmarkAi('format', 'place');
            }}
          />
        </AiHighlight>
        {/* Champ + suggestions dans un même bloc : pas d'espace entre les deux */}
        <View>
          <AiHighlight on={!!aiFilled.place} waveKey={aiFilled.place}>
            <Field
              icon={format === 'inPerson' ? 'pin' : 'link'}
              placeholder={
                format === 'inPerson'
                  ? 'Adresse ou lieu (ex. Chez moi)'
                  : 'Lien de l’event (https://…)'
              }
              value={place}
              onChangeText={(text) => {
                setPlace(text);
                setAddressChosen(false); // on retape : on propose à nouveau
                setFreePlaceChosen(false);
                unmarkAi('place');
              }}
              autoCapitalize={format === 'virtual' ? 'none' : 'sentences'}
              keyboardType={format === 'virtual' ? 'url' : 'default'}
              containerStyle={[
                showList && styles.fieldWithSuggestions,
                missing.place && styles.missing,
              ]}
            />
          </AiHighlight>
          {showList && (
            <Glass rounded={radius.l} style={styles.suggestions}>
              {/* 1. Lieu libre : garder le texte tapé tel quel */}
              <AppText variant='micro' style={styles.suggestionSection}>
                Lieu libre
              </AppText>
              <Pressable
                onPress={chooseFreePlace}
                accessibilityRole='button'
                accessibilityLabel={`Utiliser « ${place.trim()} » comme lieu`}
                style={styles.suggestion}
              >
                <Icon name='edit' size={14} color={colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <AppText variant='small' style={styles.suggestionName}>
                    Utiliser « {place.trim()} »
                  </AppText>
                  <AppText variant='micro'>Affiché tel quel, sans carte (ex. Chez Tati)</AppText>
                </View>
              </Pressable>

              {/* 2. Adresses proposées : géocodées, l'event apparaît sur la carte */}
              {suggestions.length > 0 ? (
                <View style={[styles.suggestionBorder, styles.suggestionSectionBlock]}>
                  <AppText variant='micro' style={styles.suggestionSection}>
                    Ou choisis une adresse ou un lieu
                  </AppText>
                  <AppText variant='micro' style={styles.suggestionSectionHint}>
                    Oui, prends-en un ici : ton event apparaîtra sur la carte.
                  </AppText>
                </View>
              ) : (
                <View style={[styles.suggestionBorder, styles.suggestionSectionBlock]}>
                  <AppText variant='micro' style={styles.suggestionSectionHint}>
                    Aucune adresse trouvée pour ce texte.
                  </AppText>
                </View>
              )}
              {suggestions.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => chooseAddress(s)}
                  accessibilityRole='button'
                  style={[styles.suggestion, styles.suggestionBorder]}
                >
                  {/* Un lieu (bar, resto…) ou une adresse */}
                  <Icon
                    name={s.kind === 'place' ? 'venue' : 'pin'}
                    size={14}
                    color={colors.textSecondary}
                  />
                  <View style={{ flex: 1 }}>
                    <AppText variant='small' style={styles.suggestionName}>
                      {s.name}
                    </AppText>
                    <AppText variant='micro'>{s.context}</AppText>
                  </View>
                </Pressable>
              ))}
              {/* Lieux trouvés dans OpenStreetMap : la mention est obligatoire */}
              {suggestions.some((s) => s.kind === 'place') && (
                <AppText variant='micro' style={styles.osmCredit}>
                  Lieux : © OpenStreetMap
                </AppText>
              )}
            </Glass>
          )}
        </View>

        {/* Texte libre (aucune adresse choisie) : il sera affiché tel quel, sans carte */}
        {format === 'inPerson' && place.trim() !== '' && !addressChosen && !showList && (
          <AppText variant='micro' style={styles.placeHint}>
            Choisis une adresse proposée pour que l’event apparaisse sur la carte, sinon «{' '}
            {place.trim()} » sera affiché tel quel.
          </AppText>
        )}
      </View>

      {/* Description (facultative), après le lieu comme sur la page de l'event :
          tapée, dictée à l'IA, ou écrite par l'IA */}
      <View onLayout={remember('description')}>
        <AiHighlight on={!!aiFilled.description} waveKey={aiFilled.description}>
          <Glass rounded={radius.l} style={styles.descriptionBox}>
            <TextInput
              placeholder='Description (facultatif)…'
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                unmarkAi('description');
              }}
              maxLength={DESCRIPTION_MAX}
              multiline
              style={styles.descriptionInput}
            />
          </Glass>
        </AiHighlight>
      </View>

      {/* Type : une ligne qu'on fait glisser */}
      <View onLayout={remember('type')} style={styles.section}>
        <AppText variant='label'>Type d’event</AppText>
        <AiHighlight on={!!aiFilled.type} waveKey={aiFilled.type}>
          <Glass rounded={radius.l} style={[styles.chipsBox, missing.type && styles.missing]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {TYPES.map((t) => (
                <Chip
                  key={t.value}
                  label={t.value === 'autre' && customType.trim() ? customType.trim() : t.label}
                  active={type === t.value}
                  onPress={() => {
                    if (t.value === 'autre') return openTypeModal();
                    setType(t.value);
                    unmarkAi('type');
                  }}
                />
              ))}
            </ScrollView>
          </Glass>
        </AiHighlight>
        {/* Fenêtre « Nouveau type d'event » (ouverte par la chip « Personnaliser ») */}
        <Modal visible={typeModalOpen} transparent animationType='fade' onRequestClose={cancelType}>
          <KeyboardAvoidingView
            style={styles.modalBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalCard}>
              <AppText variant='titleM'>Nouveau type d’event</AppText>
              <Glass rounded={radius.pill} style={styles.customTypeBox}>
                <TextInput
                  placeholder='Précise le type (ex. Baptême)'
                  placeholderTextColor={colors.textMuted}
                  value={draftType}
                  onChangeText={setDraftType}
                  maxLength={CUSTOM_TYPE_MAX}
                  autoFocus
                  returnKeyType='done'
                  onSubmitEditing={confirmType}
                  style={styles.customTypeInput}
                />
              </Glass>
              <Button label='Créer le type' onPress={confirmType} disabled={!draftType.trim()} />
              <Button label='Annuler' variant='verre' onPress={cancelType} />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>

      {/* Public / Privé : les mêmes boutons que dans « Modifier l'event » */}
      <View onLayout={remember('visibility')} style={styles.visibilityRow}>
        {(
          [
            { value: 'public', icon: 'unlock', title: 'Public', hint: 'Visible dans Explorer' },
            { value: 'private', icon: 'lock', title: 'Privé', hint: 'Sur invitation' },
          ] as const
        ).map((v) => (
          <AiHighlight
            key={v.value}
            on={visibility === v.value && !!aiFilled.visibility}
            waveKey={aiFilled.visibility}
            rounded={radius.m}
            style={styles.visibilityChoice}
          >
            <VisibilityOption
              active={visibility === v.value}
              icon={v.icon}
              title={v.title}
              hint={v.hint}
              onPress={() => {
                setVisibility(v.value);
                unmarkAi('visibility');
              }}
            />
          </AiHighlight>
        ))}
      </View>

      {error !== '' && (
        <AppText variant='small' style={styles.error}>
          {error}
        </AppText>
      )}

      <Button label='Créer un événement' onPress={handleCreate} loading={loading} />

      {/* Event créé : explosion plein écran, puis sa page « Modifier » (04b).
          Le formulaire sort de la pile : les retours mènent à la page de l'event, puis à l'accueil. */}
      <Explosion
        visible={!!createdId}
        withBackground
        title={createdTitle}
        message='Ton nouvel event est créé !'
        onFinish={() => {
          navigation.reset({
            index: 2,
            routes: [
              { name: 'TabNavigator' },
              { name: 'EventDetail', params: { eventId: createdId } },
              { name: 'MyEvent', params: { eventId: createdId } },
            ],
          } as never);
          setCreatedId('');
        }}
      />

      {/* 1re visite : bulles d'aide */}
      <CoachMarks screen='createEvent' steps={createTips} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiButton: {
    overflow: 'hidden', // la vague reste dans le bouton
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.rose,
  },
  half: { flex: 1 },
  visibilityRow: { flexDirection: 'row', gap: 8 }, // comme dans « Modifier l'event »
  visibilityChoice: { flex: 1, flexDirection: 'row' }, // le bouton prend toute la moitié
  section: { gap: 14 }, // un bloc de plusieurs éléments, espacés comme le reste de l'écran
  // Vide : même hauteur que le champ du nom (48 px) ; elle grandit avec le texte
  descriptionBox: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  descriptionInput: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
    padding: 0,
    textAlignVertical: 'top', // Android : le texte commence en haut de la case
    maxHeight: 150, // environ 7 lignes : au-delà, on défile dans la case (l'écran reste court)
  },
  cover: {
    aspectRatio: COVER_RATIO,
    borderRadius: radius.l,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverImage: { width: '100%', height: '100%' },
  coverWithPhoto: { borderWidth: 0 }, // plus de pointillés une fois la photo choisie
  coverEmpty: { aspectRatio: COVER_RATIO * 2 }, // sans photo : moitié moins haute
  pickerField: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  chipsBox: { padding: 6 },
  chips: { flexDirection: 'row', gap: 8 },
  error: { color: colors.rose, textAlign: 'center' },
  customTypeBox: {
    height: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  customTypeInput: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
    padding: 0,
  },
  suggestions: {
    paddingVertical: 4,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderTopWidth: 0,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  suggestionBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  suggestionSectionBlock: { paddingTop: 6 },
  suggestionSection: {
    paddingHorizontal: 14,
    paddingTop: 6,
    fontFamily: fonts.bodyMedium,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  suggestionSectionHint: { paddingHorizontal: 14, paddingBottom: 4, color: colors.textSecondary },
  placeHint: { color: colors.textSecondary, marginTop: -6, paddingHorizontal: 4 },
  suggestionName: { fontFamily: fonts.bodyMedium },
  osmCredit: { paddingHorizontal: 14, paddingVertical: 6, color: colors.textSecondary },
  missing: { borderColor: colors.danger, borderWidth: 1.5 }, // champ obligatoire resté vide
  fieldWithSuggestions: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(28, 16, 34, 0.55)', // fond sombre derrière la fenêtre
  },
  modalCard: {
    backgroundColor: colors.page,
    borderRadius: radius.xl,
    padding: 20,
    gap: 14,
  },
});
