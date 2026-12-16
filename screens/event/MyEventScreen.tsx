import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import {
  AppText,
  Button,
  Chip,
  ExpandableText,
  Field,
  Glass,
  Icon,
  IconButton,
  Prune,
  Screen,
  Segmented,
  Toggle,
} from '../../components/ui';
import { IconName } from '../../components/ui/Icon';
import Pill from '../../components/event/Pill';
import EditModal from '../../components/event/EditModal';
import VisibilityOption from '../../components/event/VisibilityOption';
import CoachMarks, { CoachStep, CoachTarget } from '../../components/CoachMarks';
import { EventDetailResponse, EventItem, EventType } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest, BACKEND_URL } from '../../utils/api';
import type { AddressSuggestion } from '../../utils/addressSearch';
import { useAddressSuggestions } from '../../utils/useAddressSuggestions';
import {
  canManage,
  formatLongDate,
  formatTitle,
  TITLE_MAX,
  TYPE_LABELS,
  isCustomType,
  LISTED_TYPES,
  typeLabel,
} from '../../utils/eventFormat';
import { colors, fonts, radius } from '../../styles/theme';

type Editing = 'title' | 'type' | 'date' | 'place' | 'description' | null;

// Ligne d'info avec un crayon à droite (date, lieu, description)
function EditableRow({
  icon,
  children,
  onPress,
  label,
}: {
  icon?: IconName;
  children: React.ReactNode;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      {/* case de largeur fixe : icônes et textes alignés d'une ligne à l'autre */}
      {icon && (
        <View style={{ width: 22, alignItems: 'center' }}>
          <Icon name={icon} size={18} color={colors.textSecondary} />
        </View>
      )}
      <View style={{ flex: 1 }}>{children}</View>
      <Icon name='edit' size={16} />
    </Pressable>
  );
}

// La description sous les infos : un trait fin au-dessus, et un peu d'air autour
const descriptionBlock = {
  marginTop: 4,
  paddingTop: 12,
  borderTopWidth: 1,
  borderTopColor: colors.divider,
} as const;

// Bulle « Gérer … » : icône, texte, et « + » rose tout à droite (invitations, coorganisateurs)
function ManageRow({
  icon,
  label,
  plusLabel,
  onPress,
  showPlus = true,
  disabled,
}: {
  icon: IconName;
  label: string;
  plusLabel: string;
  onPress: () => void;
  showPlus?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={label}
      disabled={disabled}
    >
      <Glass
        rounded={radius.pill}
        style={{
          height: 52,
          paddingLeft: 16,
          paddingRight: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Icon name={icon} />
        <AppText variant='button'>{label}</AppText>
        <View style={{ flex: 1 }} />
        {/* « + » dans la bulle, tout à droite */}
        {showPlus && (
          <Pressable
            onPress={onPress}
            accessibilityRole='button'
            accessibilityLabel={plusLabel}
            hitSlop={8}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: colors.rose,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name='plus' size={16} color={colors.onRose} />
          </Pressable>
        )}
      </Glass>
    </Pressable>
  );
}

// 04b · Personnaliser mon event (organiser, coorganiser).
// Chaque modification est enregistrée tout de suite avec PUT /events/:id.
// Les publications ne sont pas ici : elles s'ajoutent depuis le détail (5a).
// Bulles d'aide de la 1re visite de la page de modification (components/CoachMarks)
const myEventTips: CoachStep[] = [
  {
    target: 'myEvent.invite',
    title: 'Invite tes proches',
    text: 'Ajoute des personnes de l’app ou partage le lien d’invitation.',
  },
  {
    target: 'myEvent.coorganisers',
    title: 'Fais-toi aider',
    text: 'Les coorganisateurs gèrent l’event avec toi.',
  },
  {
    target: 'myEvent.preview',
    title: 'Vois ta page comme un invité',
    text: 'Ta page, telle que tes invités la voient.',
  },
  {
    title: 'Modifie',
    text: 'Appuie sur une info (nom, date, lieu, description) pour la changer.',
  },
];

export default function MyEventScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'MyEvent'>>();
  const eventId = params.eventId;
  // Ouvert juste après la création : pas de retour possible vers le formulaire (04a)
  const fromCreation = !!params.fromCreation;
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const myId = useSelector((state: { user: UserState }) => state.user.value.profile?.id);

  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fenêtre d'édition ouverte et valeurs en cours de saisie
  const [editing, setEditing] = useState<Editing>(null);
  const [draftText, setDraftText] = useState(''); // nom, lieu ou description
  const [draftType, setDraftType] = useState<EventType>('autre');
  const [draftCustomType, setDraftCustomType] = useState(''); // type créé via « Autre » (ex. « Finance »)
  const [typePopupOpen, setTypePopupOpen] = useState(false); // fenêtre « Nouveau / Modifier le type »
  const [popupText, setPopupText] = useState(''); // texte tapé dans cette fenêtre
  const [draftDate, setDraftDate] = useState(new Date());
  const [picker, setPicker] = useState<'date' | 'time' | null>(null); // sélecteur de date / heure ouvert
  const [addressChosen, setAddressChosen] = useState(false); // une suggestion a été choisie
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDetail(await apiRequest<EventDetailResponse>(`/events/${eventId}`, { token }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger l’événement.');
    } finally {
      setLoading(false);
    }
  }, [eventId, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const format = detail?.event.format;
  const { suggestions } = useAddressSuggestions(
    draftText, editing === 'place' && format === 'inPerson' && !addressChosen,
  );

  // Après une création : pas de geste de balayage (iPhone) ni de bouton retour (Android),
  // qui ramèneraient au formulaire de création. On quitte par la flèche retour (→ page de l'event).
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !fromCreation });
  }, [navigation, fromCreation]);
  useFocusEffect(
    useCallback(() => {
      if (!fromCreation) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => true); // true = retour ignoré
      return () => sub.remove();
    }, [fromCreation]),
  );

  const goBack = () => {
    // Juste après une création : page de l'event, avec l'accueil derrière (pas le formulaire)
    if (fromCreation) {
      return navigation.reset({
        index: 1,
        routes: [{ name: 'TabNavigator' }, { name: 'EventDetail', params: { eventId } }],
      });
    }
    if (navigation.canGoBack()) return navigation.goBack();
    navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] });
  };

  // Chargement / erreur / pas le droit de modifier
  if (loading || !detail || !canManage(detail.myRole)) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
        {loading ? (
          <ActivityIndicator color={colors.rose} accessibilityLabel="Chargement de l'événement" />
        ) : (
          <View style={{ gap: 12, alignItems: 'center' }}>
            <AppText variant='body' style={{ textAlign: 'center' }}>
              {error ??
                'Seuls l’organisateur et les coorganisateurs peuvent modifier cet événement.'}
            </AppText>
            {error && (
              <Button
                label='Réessayer'
                size='S'
                onPress={() => {
                  setLoading(true);
                  load();
                }}
              />
            )}
            <Button label='Retour' size='S' variant='verre' onPress={goBack} />
          </View>
        )}
      </Screen>
    );
  }

  const { event } = detail;
  const isFinished = detail.isFinished || Date.parse(event.date) <= Date.now();
  const isCreator = !!myId && event.organiser?._id === myId; // lui seul peut supprimer l'event
  const setEvent = (updated: EventItem) => setDetail({ ...detail, event: updated });
  const soon = () => Alert.alert('Bientôt disponible', 'Ce réglage arrive bientôt.');
  // 04c : on passe le token d'invitation (renvoyé aux gestionnaires) pour afficher le lien à partager.
  // Cet écran est réservé aux gestionnaires : le token est donc toujours là.
  const goToInvite = () => {
    if (isFinished || !event.inviteToken) return;
    navigation.navigate('Invite', {
      eventId: event._id,
      title: event.title,
      visibility: event.visibility,
      inviteToken: event.inviteToken,
    });
  };

  // Enregistre des champs (PUT /events/:id en JSON) et met l'écran à jour avec la réponse
  const save = async (fields: Record<string, string | boolean>) => {
    setSaving(true);
    try {
      const data = await apiRequest<{ event: EventItem }>(`/events/${event._id}`, {
        token,
        method: 'PUT',
        body: fields,
      });
      setEvent(data.event);
      setEditing(null);
    } catch (e) {
      Alert.alert(
        'Modification impossible',
        e instanceof Error ? e.message : 'Réessaie plus tard.',
      );
    } finally {
      setSaving(false);
    }
  };

  // Changer la couverture : la photo part dans le formulaire (coverImage), le backend gère Cloudinary
  const changeCover = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled) return;
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('coverImage', new File(result.assets[0].uri));
      const response = await expoFetch(`${BACKEND_URL}/events/${event._id}`, {
        method: 'PUT',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.result)
        throw new Error(data?.error ?? `Envoi impossible (HTTP ${response.status}).`);
      setEvent(data.event);
    } catch (e) {
      Alert.alert(
        'Couverture non modifiée',
        e instanceof Error ? e.message : 'Réessaie plus tard.',
      );
    } finally {
      setSaving(false);
    }
  };

  // Ouvre une fenêtre d'édition, préremplie avec la valeur actuelle
  const open = (what: Exclude<Editing, null>) => {
    if (what === 'title') setDraftText(event.title);
    if (what === 'description') setDraftText(event.description ?? '');
    if (what === 'place')
      setDraftText(
        event.format === 'virtual'
          ? (event.onlineUrl ?? '')
          : (event.location?.address ?? event.place ?? ''),
      );
    if (what === 'type') {
      // Type créé (« Finance ») → sa chip remplace « Autre » et est sélectionnée
      const custom = isCustomType(event.type);
      setDraftCustomType(custom ? event.type : '');
      setDraftType(custom ? 'autre' : (event.type as EventType));
      setTypePopupOpen(false);
    }
    if (what === 'date') setDraftDate(new Date(event.date));
    // Adresse actuelle déjà valide : pas de suggestions tant qu'on ne retape pas (un lieu en texte libre reste libre)
    setAddressChosen(what === 'place' && !!event.location?.address);
    setEditing(what);
  };

  // « Valider » dans le sélecteur : on garde le jour OU l'heure choisi(e) dans draftDate
  const onConfirmPicker = (selected: Date) => {
    const next = new Date(draftDate);
    if (picker === 'date')
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    else next.setHours(selected.getHours(), selected.getMinutes());
    setDraftDate(next);
    setPicker(null);
  };

  // Choix d'une suggestion d'adresse : remplit le champ et ferme la liste
  const chooseAddress = (suggestion: AddressSuggestion) => {
    setDraftText(suggestion.label);
    setAddressChosen(true);
  };

  // Chip « Autre » ou chip du type créé : ouvre la fenêtre, pré-remplie avec le type créé
  const openTypePopup = () => {
    setPopupText(draftCustomType);
    setTypePopupOpen(true);
  };

  // « Valider » : crée ou modifie le type, et le sélectionne
  const confirmTypePopup = () => {
    if (!popupText.trim()) return;
    setDraftCustomType(popupText.trim());
    setDraftType('autre');
    setTypePopupOpen(false);
  };

  const saveCurrent = () => {
    if (editing === 'title') return save({ title: draftText });
    if (editing === 'description') return save({ description: draftText });
    if (editing === 'type') {
      if (draftType !== 'autre') return save({ type: draftType });
      if (!draftCustomType.trim()) return; // « Autre » sans type créé : rien à enregistrer
      return save({ type: draftCustomType.trim() });
    }
    if (editing === 'date') return save({ date: draftDate.toISOString() });
    if (editing === 'place')
      return save(
        event.format === 'virtual'
          ? { onlineUrl: draftText }
          : addressChosen
            ? { address: draftText } // adresse proposée → géocodée (carte)
            : { place: draftText }, // texte libre (« Chez moi »)
      );
  };

  // Supprimer l'event (DELETE /events/:id), après confirmation, puis retour à l'Accueil
  const confirmDeleteEvent = () =>
    Alert.alert(
      'Supprimer cet événement ?',
      'L’événement, ses publications, ses photos et les invitations seront supprimés pour tout le monde. Cette action est définitive.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/events/${event._id}`, { token, method: 'DELETE' });
              navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] });
            } catch (e) {
              Alert.alert(
                'Suppression impossible',
                e instanceof Error ? e.message : 'Réessaie plus tard.',
              );
            }
          },
        },
      ],
    );

  const place =
    event.format === 'virtual'
      ? (event.onlineUrl ?? 'Lien de la visio')
      : event.location?.address
        ? [event.location.address, event.location.city].filter(Boolean).join(' · ')
        : (event.place ?? '');
  const isPrivate = event.visibility === 'private';

  return (
    // Pas de barre d'onglets : écran de réglage, on en sort par le bouton retour
    <Screen gap={12}>
      {/* En-tête : retour · nom (crayon) · voir comme un invité */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {/* Pas de flèche retour après une création */}
        <IconButton icon='back' label='Retour' onPress={goBack} />
        <Pressable
          onPress={() => open('title')}
          accessibilityRole='button'
          accessibilityLabel='Modifier le nom'
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {/* Titre : 16 caractères par ligne, 2 lignes maximum */}
          <AppText
            variant='titleM'
            numberOfLines={2}
            style={{ color: colors.rose, flexShrink: 1, textAlign: 'center' }}
          >
            {formatTitle(event.title)}
          </AppText>
          <Icon name='edit' size={14} />
        </Pressable>
        <CoachTarget id='myEvent.preview'>
          <IconButton
            icon='eye'
            label='Voir comme un invité'
            onPress={() => navigation.navigate('EventDetail', { eventId: event._id })}
          />
        </CoachTarget>
      </View>

      {/* Couverture (appui → changer la photo) + type + Privé/Public, puis date / lieu / description */}
      <Glass rounded={radius.xl}>
        <Pressable
          style={{ height: 220 }}
          onPress={changeCover}
          accessibilityRole='button'
          accessibilityLabel='Changer la couverture'
        >
          {event.coverImage?.url ? (
            <Image
              source={{ uri: event.coverImage.url }}
              style={{ width: '100%', height: '100%' }}
              resizeMode='cover'
            />
          ) : (
            <Prune rounded={0} style={{ flex: 1 }} />
          )}
          {/* Type (modifiable), en haut à gauche de la photo */}
          <View
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Pressable
              onPress={() => open('type')}
              accessibilityRole='button'
              accessibilityLabel='Modifier le type'
            >
              <Pill label={typeLabel(event.type)} rose />
            </Pressable>
          </View>
          {/* Privé / Public, en haut à droite de la photo (comme sur la maquette) */}
          <View testID='visibility-badge' style={{ position: 'absolute', top: 12, right: 12 }}>
            <Pill label={isPrivate ? 'Privé' : 'Public'} icon={isPrivate ? 'lock' : 'unlock'} />
          </View>
          {saving && !editing && (
            <View
              style={{
                position: 'absolute',
                inset: 0,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(28,16,34,0.25)',
              }}
            >
              <ActivityIndicator color={colors.white} />
            </View>
          )}
        </Pressable>

        <View style={{ padding: 16, gap: 12 }}>
          {editing === 'date' ? (
            // Champs Date + Heure, comme à la création (le sélecteur s'ouvre par-dessus l'écran)
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  style={{ flex: 1 }}
                  onPress={() => setPicker('date')}
                  accessibilityRole='button'
                  accessibilityLabel='Choisir la date'
                >
                  <Glass
                    rounded={radius.l}
                    style={{
                      height: 48,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingHorizontal: 14,
                    }}
                  >
                    <Icon name='calendar' size={18} color={colors.textSecondary} />
                    <AppText>{draftDate.toLocaleDateString('fr-FR')}</AppText>
                  </Glass>
                </Pressable>
                <Pressable
                  style={{ flex: 1 }}
                  onPress={() => setPicker('time')}
                  accessibilityRole='button'
                  accessibilityLabel="Choisir l'heure"
                >
                  <Glass
                    rounded={radius.l}
                    style={{
                      height: 48,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingHorizontal: 14,
                    }}
                  >
                    <Icon name='clock' size={18} color={colors.textSecondary} />
                    <AppText>
                      {draftDate.toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </AppText>
                  </Glass>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  label='Annuler'
                  size='S'
                  variant='verre'
                  onPress={() => setEditing(null)}
                  style={{ flex: 1 }}
                />
                <Button
                  label='Enregistrer'
                  size='S'
                  loading={saving}
                  onPress={saveCurrent}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <EditableRow icon='clock' label='Modifier la date' onPress={() => open('date')}>
              <AppText variant='body' style={{ color: colors.textSecondary }}>
                {formatLongDate(event.date)}
              </AppText>
            </EditableRow>
          )}
          <EditableRow
            icon={event.format === 'virtual' ? 'link' : 'pin'}
            label='Modifier le lieu'
            onPress={() => open('place')}
          >
            <AppText variant='body' style={{ color: colors.textSecondary }}>
              {place}
            </AppText>
          </EditableRow>
          {/* Description : un paragraphe, séparé des infos par un trait fin (comme sur la page de l'event).
              Longue : repliée sur 4 lignes, « Voir plus » pour tout lire */}
          <View style={descriptionBlock}>
            <EditableRow label='Modifier la description' onPress={() => open('description')}>
              {event.description ? (
                <ExpandableText variant='body' style={{ lineHeight: 22 }}>
                  {event.description}
                </ExpandableText>
              ) : (
                <AppText variant='body' style={{ lineHeight: 22, color: colors.textMuted }}>
                  Ajoute une description pour tes invités
                </AppText>
              )}
            </EditableRow>
          </View>
        </View>
      </Glass>

      {/* Invitations (→ 04c) */}
      <CoachTarget id='myEvent.invite'>
        <ManageRow
          icon='users'
          label={isFinished ? 'Ils ont participé' : 'Gérer les invitations'}
          plusLabel='Inviter'
          onPress={() => goToInvite()}
          showPlus={!isFinished}
          disabled={isFinished}
        />
      </CoachTarget>

      {/* Coorganisateurs : juste sous les invitations (organisateur, coorganisateurs ; pas après l'event) */}
      {!isFinished && (detail.myRole === 'organiser' || detail.myRole === 'coorganiser') && (
        <CoachTarget id='myEvent.coorganisers'>
          <ManageRow
            icon='crown'
            label='Gérer les coorganisateurs'
            plusLabel='Ajouter un coorganisateur'
            onPress={() =>
              navigation.navigate('Coorganisers', {
                eventId: event._id,
                title: event.title,
                visibility: event.visibility,
              })
            }
          />
        </CoachTarget>
      )}

      {/* En personne / Virtuel : affiché, pas encore modifiable (hors sprint) */}
      <Segmented
        stretch
        options={[
          { value: 'inPerson', label: 'En personne' },
          { value: 'virtual', label: 'Virtuel' },
        ]}
        value={event.format}
        onChange={soon}
      />

      {/* Public / Privé : enregistré tout de suite */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <VisibilityOption
          active={!isPrivate}
          icon='unlock'
          title='Public'
          hint='Visible dans Explorer'
          onPress={() => isPrivate && save({ visibility: 'public' })}
        />
        <VisibilityOption
          active={isPrivate}
          icon='lock'
          title='Privé'
          hint='Sur invitation'
          onPress={() => !isPrivate && save({ visibility: 'private' })}
        />
      </View>

      <Glass
        rounded={radius.l}
        style={{
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <AppText variant='body'>Afficher la liste des invités</AppText>
        <Toggle value={event.showGuestList} onChange={(value) => save({ showGuestList: value })} />
      </Glass>

      {/* Supprimer l'event : créateur uniquement, à la fin du contenu (juste au-dessus de la barre) */}
      {isCreator && (
        <Button label='Supprimer mon événement' onPress={confirmDeleteEvent} />
      )}

      {/* Fenêtres d'édition */}
      <EditModal
        visible={editing === 'title'}
        title='Nom de l’événement'
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        <Field
          placeholder='Nom de l’événement'
          value={draftText}
          onChangeText={setDraftText}
          maxLength={TITLE_MAX}
          autoFocus
        />
        {/* Compteur : passe en rose avec un message quand la limite est atteinte */}
        <AppText
          variant='small'
          style={{
            textAlign: 'right',
            color: draftText.length >= TITLE_MAX ? colors.rose : colors.textMuted,
          }}
        >
          {draftText.length >= TITLE_MAX
            ? `Maximum atteint : ${TITLE_MAX} caractères`
            : `${draftText.length}/${TITLE_MAX}`}
        </AppText>
      </EditModal>

      <EditModal
        visible={editing === 'description'}
        title='Description'
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        <Glass rounded={radius.l} style={{ padding: 14 }}>
          <TextInput
            value={draftText}
            onChangeText={setDraftText}
            placeholder='Ce que tes invités doivent savoir…'
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            style={{
              minHeight: 110,
              textAlignVertical: 'top',
              fontFamily: fonts.body,
              fontSize: 15,
              color: colors.text,
            }}
          />
        </Glass>
      </EditModal>

      <EditModal
        visible={editing === 'type'}
        title='Ajout type'
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
        overlay={
          typePopupOpen && (
            <KeyboardAvoidingView
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                justifyContent: 'center',
                padding: 24,
                backgroundColor: 'rgba(28, 16, 34, 0.55)',
              }}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View
                style={{
                  backgroundColor: colors.page,
                  borderRadius: radius.xl,
                  padding: 20,
                  gap: 14,
                }}
              >
                <AppText variant='titleM'>
                  {draftCustomType ? 'Modifier le type' : 'Nouveau type d’event'}
                </AppText>
                <Glass
                  rounded={radius.pill}
                  style={{ height: 38, justifyContent: 'center', paddingHorizontal: 14 }}
                >
                  <TextInput
                    placeholder='Précise le type (ex. Baptême)'
                    placeholderTextColor={colors.textMuted}
                    value={popupText}
                    onChangeText={setPopupText}
                    maxLength={30}
                    autoFocus
                    returnKeyType='done'
                    onSubmitEditing={confirmTypePopup}
                    style={{ fontFamily: fonts.body, fontSize: 14, color: colors.text, padding: 0 }}
                  />
                </Glass>
                <Button label='Valider' onPress={confirmTypePopup} disabled={!popupText.trim()} />
                <Button label='Annuler' variant='verre' onPress={() => setTypePopupOpen(false)} />
              </View>
            </KeyboardAvoidingView>
          )
        }
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LISTED_TYPES.map((t) => (
            <Chip
              key={t}
              label={TYPE_LABELS[t]}
              active={draftType === t}
              onPress={() => setDraftType(t)}
            />
          ))}
          {/* Type créé (« Finance ») à la place de « Autre » ; un appui ouvre la fenêtre pour le modifier */}
          <Chip
            label={draftCustomType || TYPE_LABELS.autre}
            active={draftType === 'autre'}
            onPress={openTypePopup}
          />
        </View>
      </EditModal>

      <EditModal
        visible={editing === 'place'}
        title='Ajout lieux'
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        {event.format === 'virtual' ? (
          <Field
            icon='link'
            placeholder='https://…'
            value={draftText}
            onChangeText={setDraftText}
            keyboardType='url'
            autoCapitalize='none'
            autoCorrect={false}
          />
        ) : (
          <View style={{ gap: 8 }}>
            <Field
              icon='pin'
              placeholder='Adresse ou lieu (ex. Chez moi)'
              value={draftText}
              onChangeText={(text) => {
                setDraftText(text);
                setAddressChosen(false); // on retape : on propose à nouveau
              }}
            />
            {suggestions.length > 0 && (
              <Glass rounded={radius.l} style={{ paddingVertical: 4 }}>
                {suggestions.map((s, index) => (
                  <Pressable
                    key={s.id}
                    onPress={() => chooseAddress(s)}
                    accessibilityRole='button'
                    accessibilityLabel={s.label}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      ...(index > 0
                        ? { borderTopWidth: 1, borderTopColor: colors.divider }
                        : {}),
                    }}
                  >
                    {/* Un lieu (bar, resto…) ou une adresse */}
                    <Icon
                      name={s.kind === 'place' ? 'venue' : 'pin'}
                      size={14}
                      color={colors.textSecondary}
                    />
                    <View style={{ flex: 1 }}>
                      <AppText variant='small' style={{ fontFamily: fonts.bodyMedium }}>
                        {s.name}
                      </AppText>
                      <AppText variant='micro'>{s.context}</AppText>
                    </View>
                  </Pressable>
                ))}
                {/* Lieux trouvés dans OpenStreetMap : la mention est obligatoire */}
                {suggestions.some((s) => s.kind === 'place') && (
                  <AppText
                    variant='micro'
                    style={{ paddingHorizontal: 14, paddingVertical: 6, color: colors.textSecondary }}
                  >
                    Lieux : © OpenStreetMap
                  </AppText>
                )}
              </Glass>
            )}
          </View>
        )}
      </EditModal>

      {/* Sélecteur de date / heure : le même que sur l'écran de création */}
      <DateTimePickerModal
        isVisible={picker !== null}
        mode={picker ?? 'date'}
        date={draftDate}
        minimumDate={picker === 'date' ? new Date() : undefined}
        display={Platform.OS === 'ios' ? (picker === 'date' ? 'inline' : 'spinner') : 'default'}
        locale='fr-FR'
        is24Hour
        themeVariant='light'
        isDarkModeEnabled={false}
        accentColor={colors.rose}
        confirmTextIOS='Valider'
        cancelTextIOS='Annuler'
        onConfirm={onConfirmPicker}
        onCancel={() => setPicker(null)}
      />

      {/* 1re visite : bulles d'aide (pas sur un event terminé : on ne peut plus inviter) */}
      <CoachMarks screen='myEvent' steps={myEventTips} ready={!isFinished} />
    </Screen>
  );
}
