import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, TextInput, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  AppText,
  Badge,
  Button,
  Chip,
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
import { StaticTabBar } from '../../components/TabBar';
import { EventDetailResponse, EventItem, EventType } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest, BACKEND_URL } from '../../utils/api';
import { canManage, formatLongDate, TYPE_LABELS } from '../../utils/eventFormat';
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
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      {icon && <Icon name={icon} size={18} />}
      <View style={{ flex: 1 }}>{children}</View>
      <Icon name="edit" size={16} />
    </Pressable>
  );
}

// Choix Public / Privé
function VisibilityOption({
  active,
  icon,
  title,
  hint,
  onPress,
}: {
  active: boolean;
  icon: IconName;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1 }}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      accessibilityLabel={title}
    >
      <Glass
        rounded={radius.m}
        style={{
          padding: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderWidth: active ? 1.5 : 1,
          borderColor: active ? colors.rose : colors.glassBorder,
        }}
      >
        <Icon name={icon} size={18} color={active ? colors.rose : colors.text} />
        <View>
          <AppText variant="cardTitle">{title}</AppText>
          <AppText variant="micro">{hint}</AppText>
        </View>
      </Glass>
    </Pressable>
  );
}

// 04b · Personnaliser mon event (organiser, admin, editor).
// Chaque modification est enregistrée tout de suite avec PUT /events/:id.
// Les publications ne sont pas ici : elles s'ajoutent depuis le détail (5a).
export default function MyEventScreen() {
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'MyEvent'>>();
  const eventId = params.eventId;
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const myId = useSelector((state: { user: UserState }) => state.user.value.profile?.id);

  const [detail, setDetail] = useState<EventDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fenêtre d'édition ouverte et valeurs en cours de saisie
  const [editing, setEditing] = useState<Editing>(null);
  const [draftText, setDraftText] = useState(''); // nom, lieu ou description
  const [draftType, setDraftType] = useState<EventType>('autre');
  const [draftDate, setDraftDate] = useState(new Date());
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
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

  const goBack = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.reset({ index: 0, routes: [{ name: 'TabNavigator' }] });

  // Chargement / erreur / pas le droit de modifier
  if (loading || !detail || !canManage(detail.myRole)) {
    return (
      <Screen style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
        {loading ? (
          <ActivityIndicator color={colors.rose} accessibilityLabel="Chargement de l'événement" />
        ) : (
          <View style={{ gap: 12, alignItems: 'center' }}>
            <AppText variant="body" style={{ textAlign: 'center' }}>
              {error ??
                'Seuls l’organisateur, les admins et les éditeurs peuvent modifier cet événement.'}
            </AppText>
            {error && (
              <Button
                label="Réessayer"
                size="S"
                onPress={() => {
                  setLoading(true);
                  load();
                }}
              />
            )}
            <Button label="Retour" size="S" variant="verre" onPress={goBack} />
          </View>
        )}
      </Screen>
    );
  }

  const { event, participantsCount } = detail;
  const isCreator = !!myId && event.organiser?._id === myId; // lui seul peut supprimer l'event
  const setEvent = (updated: EventItem) => setDetail({ ...detail, event: updated });
  const soon = () => Alert.alert('Bientôt disponible', 'Ce réglage arrive bientôt.');
  // 04c : on passe le token d'invitation (renvoyé aux gestionnaires) pour afficher le lien à partager
  const goToInvite = () =>
    navigation.navigate('Invite', {
      eventId: event._id,
      title: event.title,
      visibility: event.visibility,
      inviteToken: event.inviteToken,
    });

  // Enregistre des champs texte (PUT /events/:id en JSON) et met l'écran à jour avec la réponse
  const save = async (fields: Record<string, string>) => {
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
        event.format === 'virtual' ? (event.onlineUrl ?? '') : (event.location?.address ?? ''),
      );
    if (what === 'type') setDraftType(event.type);
    if (what === 'date') setDraftDate(new Date(event.date));
    setEditing(what);
  };

  // Sélecteur de date ou d'heure : on garde le jour OU l'heure choisi(e) dans draftDate
  const onPick = (e: { type: string }, selected?: Date) => {
    const mode = picker;
    setPicker(null);
    if (e.type !== 'set' || !selected) return;
    const next = new Date(draftDate);
    if (mode === 'date')
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    else next.setHours(selected.getHours(), selected.getMinutes());
    setDraftDate(next);
  };

  const saveCurrent = () => {
    if (editing === 'title') return save({ title: draftText });
    if (editing === 'description') return save({ description: draftText });
    if (editing === 'type') return save({ type: draftType });
    if (editing === 'date') return save({ date: draftDate.toISOString() });
    if (editing === 'place')
      return save(event.format === 'virtual' ? { onlineUrl: draftText } : { address: draftText });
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
      : [event.location?.address, event.location?.city].filter(Boolean).join(' · ');
  const isPrivate = event.visibility === 'private';

  return (
    // Barre de navigation en bas (comme sur la maquette) : withTabBar laisse la place en bas du contenu
    <Screen gap={12} withTabBar footer={<StaticTabBar />}>
      {/* En-tête : Privé/Public · nom (crayon) · voir comme un invité */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconButton icon="back" label="Retour" onPress={goBack} />
        <Pill label={isPrivate ? 'Privé' : 'Public'} icon={isPrivate ? 'lock' : 'globe'} />
        <Pressable
          onPress={() => open('title')}
          accessibilityRole="button"
          accessibilityLabel="Modifier le nom"
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <AppText variant="titleM" numberOfLines={1} style={{ color: colors.rose, flexShrink: 1 }}>
            {event.title}
          </AppText>
          <Icon name="edit" size={14} />
        </Pressable>
        <IconButton
          icon="eye"
          label="Voir comme un invité"
          onPress={() => navigation.navigate('EventDetail', { eventId: event._id })}
        />
      </View>

      {/* Couverture (bouton image) + type, puis date / lieu / description modifiables */}
      <Glass rounded={radius.xl}>
        <View style={{ height: 220 }}>
          {event.coverImage?.url ? (
            <Image
              source={{ uri: event.coverImage.url }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="cover"
            />
          ) : (
            <Prune rounded={0} style={{ flex: 1 }} />
          )}
          <Pressable
            onPress={() => open('type')}
            accessibilityRole="button"
            accessibilityLabel="Modifier le type"
            style={{ position: 'absolute', top: 12, left: 12 }}
          >
            <Pill label={TYPE_LABELS[event.type] ?? 'Autre'} rose />
          </Pressable>
          <View style={{ position: 'absolute', top: 10, right: 10 }}>
            <IconButton
              icon="image"
              variant="rose"
              size={36}
              label="Changer la couverture"
              onPress={changeCover}
            />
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
        </View>

        <View style={{ padding: 16, gap: 12 }}>
          <EditableRow icon="clock" label="Modifier la date" onPress={() => open('date')}>
            <AppText variant="body">{formatLongDate(event.date)}</AppText>
          </EditableRow>
          <EditableRow
            icon={event.format === 'virtual' ? 'link' : 'pin'}
            label="Modifier le lieu"
            onPress={() => open('place')}
          >
            <AppText variant="body">{place}</AppText>
          </EditableRow>
          <EditableRow label="Modifier la description" onPress={() => open('description')}>
            <AppText
              variant="cardTitle"
              style={{ lineHeight: 22, color: event.description ? colors.text : colors.textMuted }}
            >
              {event.description || 'Ajoute une description pour tes invités'}
            </AppText>
          </EditableRow>
        </View>
      </Glass>

      {/* Invitations (→ 04c) */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          style={{ flex: 1 }}
          onPress={() => goToInvite()}
          accessibilityRole="button"
          accessibilityLabel="Gérer les invitations"
        >
          <Glass
            rounded={radius.pill}
            style={{
              height: 52,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Icon name="users" />
            <AppText variant="button" style={{ flex: 1 }}>
              Gérer les invitations
            </AppText>
            <Badge label={String(participantsCount)} variant="rose" />
          </Glass>
        </Pressable>
        <IconButton
          icon="plus"
          variant="rose"
          size={52}
          label="Inviter"
          onPress={() => goToInvite()}
        />
      </View>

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
          icon="globe"
          title="Public"
          hint="Visible dans Explorer"
          onPress={() => isPrivate && save({ visibility: 'public' })}
        />
        <VisibilityOption
          active={isPrivate}
          icon="lock"
          title="Privé"
          hint="Sur invitation"
          onPress={() => !isPrivate && save({ visibility: 'private' })}
        />
      </View>

      {/* Coorganisateur et liste des invités : affichés, pas encore branchés (hors sprint) */}
      <Pressable
        onPress={soon}
        accessibilityRole="button"
        accessibilityLabel="Ajouter un coorganisateur"
      >
        <Field
          icon="users"
          placeholder="Ajouter un coorganisateur"
          editable={false}
          pointerEvents="none"
        />
      </Pressable>
      <Glass
        rounded={radius.l}
        style={{
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <AppText variant="body">Afficher la liste des invités</AppText>
        <Toggle value={event.showGuestList} onChange={soon} />
      </Glass>

      {/* Supprimer l'event : créateur uniquement, à la fin du contenu (juste au-dessus de la barre) */}
      {isCreator && (
        <Button label="Supprimer mon événement" icon="trash" onPress={confirmDeleteEvent} />
      )}

      {/* Fenêtres d'édition */}
      <EditModal
        visible={editing === 'title'}
        title="Nom de l’événement"
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        <Field
          placeholder="Nom de l’événement"
          value={draftText}
          onChangeText={setDraftText}
          maxLength={80}
          autoFocus
        />
      </EditModal>

      <EditModal
        visible={editing === 'description'}
        title="Description"
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        <Glass rounded={radius.l} style={{ padding: 14 }}>
          <TextInput
            value={draftText}
            onChangeText={setDraftText}
            placeholder="Ce que tes invités doivent savoir…"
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
        title="Ajout type"
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(TYPE_LABELS) as EventType[]).map((t) => (
            <Chip
              key={t}
              label={TYPE_LABELS[t]}
              active={draftType === t}
              onPress={() => setDraftType(t)}
            />
          ))}
        </View>
      </EditModal>

      <EditModal
        visible={editing === 'place'}
        title="Ajout lieux"
        onClose={() => setEditing(null)}
        onSave={saveCurrent}
        saving={saving}
      >
        {event.format === 'virtual' ? (
          <Field
            icon="link"
            placeholder="https://…"
            value={draftText}
            onChangeText={setDraftText}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : (
          <Field
            icon="pin"
            placeholder="Adresse (rue, ville)"
            value={draftText}
            onChangeText={setDraftText}
          />
        )}
      </EditModal>

      <EditModal
        visible={editing === 'date'}
        title="Ajout date"
        onClose={() => {
          setPicker(null);
          setEditing(null);
        }}
        onSave={saveCurrent}
        saving={saving}
      >
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label={draftDate.toLocaleDateString('fr-FR')}
            icon="calendar"
            variant="verre"
            onPress={() => setPicker('date')}
            style={{ flex: 1 }}
          />
          <Button
            label={`${String(draftDate.getHours()).padStart(2, '0')}:${String(draftDate.getMinutes()).padStart(2, '0')}`}
            icon="clock"
            variant="verre"
            onPress={() => setPicker('time')}
            style={{ flex: 1 }}
          />
        </View>
        {picker && (
          <DateTimePicker
            mode={picker}
            value={draftDate}
            minimumDate={picker === 'date' ? new Date() : undefined}
            is24Hour
            onChange={onPick}
          />
        )}
      </EditModal>
    </Screen>
  );
}
