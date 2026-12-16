import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';

import {
  AppText,
  Badge,
  Button,
  Explosion,
  Field,
  Glass,
  Header,
  Screen,
  SearchBar,
} from '../../components/ui';
import UserRow, { USER_ROW_HEIGHT } from '../../components/UserRow';
import CoachMarks, { CoachStep, CoachTarget } from '../../components/CoachMarks';
import { UserState } from '../../reducers/user';
import { RootStackParams } from '../../types/navigation';
import { useLeaveGuard } from '../../utils/useLeaveGuard';
import { colors, radius } from '../../styles/theme';

import { apiRequest, ApiError, BACKEND_URL } from '../../utils/api';

// Recherche : 10 résultats au maximum, dont 5 visibles (les autres en faisant défiler)
const MAX_RESULTS = 10;
const VISIBLE_RESULTS = 5;
const LIST_PADDING = 6; // marge en haut et en bas des listes

// Un user renvoyé par GET /users/search
type FoundUser = {
  _id: string;
  firstname: string;
  lastname: string;
  avatar?: { url: string };
};

// Écran 04c « Inviter des participants »
// Bulles d'aide de la 1re visite de l'écran Inviter (components/CoachMarks)
const inviteTips: CoachStep[] = [
  {
    target: 'invite.share',
    title: 'Partage le lien',
    text: 'Envoie-le par SMS ou WhatsApp, même à ceux qui n’ont pas l’app.',
  },
  {
    target: 'invite.search',
    title: 'Cherche un nom',
    text: 'Trouve quelqu’un dans l’app et appuie sur Ajouter.',
  },
  {
    target: 'invite.send',
    title: 'Envoie',
    text: 'Appuie sur « Envoyer les invitations » pour prévenir les personnes ajoutées.',
  },
];

export default function InviteScreen() {
  const navigation = useNavigation();
  const { eventId, title, visibility, inviteToken } =
    useRoute<RouteProp<RootStackParams, 'Invite'>>().params;
  const token = useSelector((state: { user: UserState }) => state.user.value.token);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoundUser[]>([]); // résultats de la recherche en cours
  const [toInvite, setToInvite] = useState<FoundUser[]>([]); // « Liste d'invitation à envoyer »
  const [sentIds, setSentIds] = useState<string[]>([]); // déjà invités (envoyés pendant cette visite)
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [celebrate, setCelebrate] = useState(false); // explosion de confettis après l'envoi

  // Lien https, cliquable dans toutes les messageries : la page /join du backend ouvre l'app (écran Join).
  // appLink = exp://…/--/event/<token> dans Expo Go, myevent://event/<token> dans une app installée
  const appLink = Linking.createURL(`event/${inviteToken}`);
  const inviteLink = `${BACKEND_URL}/join/${inviteToken}?app=${encodeURIComponent(appLink)}`;
  const subtitle = `${title} · ${visibility === 'private' ? 'privé' : 'public'}`;

  // Recherche dès la 1re lettre : on attend 300 ms après la dernière lettre tapée avant d'appeler le backend
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }

    let cancelled = false; // ignore la réponse si l'utilisateur a retapé entre-temps
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest<{ users: FoundUser[] }>(
          `/users/search?q=${encodeURIComponent(q)}`, { token, fallback: 'Recherche impossible.' },
        );
        if (cancelled) return;
        setResults(data.users.slice(0, MAX_RESULTS));
        setError('');
      } catch (error) {
        if (!cancelled) {
          setError(error instanceof ApiError ? error.message : 'Recherche impossible. Vérifie ta connexion.');
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, token]);

  // À l'ouverture : les personnes déjà invitées (en base) s'affichent en « Invité »
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiRequest<{ participants: { user: { _id: string } }[] }>(
          `/events/${eventId}/participants`, { token },
        );
        if (cancelled) return;
        const ids = data.participants.map((p) => p.user._id);
        // on fusionne : ne pas effacer ceux envoyés pendant que la liste chargeait
        setSentIds((prev) => [...new Set([...prev, ...ids])]);
      } catch {
        // sans la liste, l'écran marche quand même : « Invité » apparaîtra après l'envoi
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, token]);

  // ---------- Lien d'invitation ----------

  const copyLink = async () => {
    await Clipboard.setStringAsync(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Ouvre la fenêtre de partage d'iOS ou d'Android
  const shareLink = async () => {
    try {
      await Share.share({
        message: `Rejoins « ${title} » sur myEvent : ${inviteLink}`,
      });
    } catch {
      setError('Partage impossible.');
    }
  };

  // ---------- Liste d'invitation ----------

  const add = (user: FoundUser) => {
    setMessage('');
    setToInvite((list) => (list.some((u) => u._id === user._id) ? list : [...list, user]));
  };

  const remove = (id: string) => {
    setToInvite((list) => list.filter((u) => u._id !== id));
  };

  const sendInvitations = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const data = await apiRequest<{ invited: string[]; alreadyParticipants: string[] }>(
        `/events/${eventId}/invite`,
        { token, method: 'POST', body: { userIds: toInvite.map((u) => u._id) }, fallback: 'Invitations impossibles.' },
      );

      setSentIds((ids) => [...ids, ...data.invited, ...data.alreadyParticipants]);
      setToInvite([]);
      setQuery(''); // vide le champ de recherche (les résultats disparaissent avec)

      const count = data.invited.length;
      let text =
        count > 1 ? `${count} invitations envoyées.` : count === 1 ? '1 invitation envoyée.' : '';
      if (data.alreadyParticipants.length > 0) {
        text += `${text ? ' ' : ''}${data.alreadyParticipants.length} déjà invité(s).`;
      }
      setMessage(text);
      if (count > 0) setCelebrate(true); // pas de fête si tout le monde était déjà invité
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Invitations impossibles. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  // Quitter (Terminé, retour, glissement du doigt) avec des invitations non envoyées → confirmation
  useLeaveGuard(
    toInvite.length > 0,
    'Invitations non envoyées',
    `Tu as encore ${toInvite.length} personne(s) dans ta liste d’invitation. Elles ne recevront rien si tu quittes.`,
  );
  const handleDone = () => navigation.goBack();

  // Bouton à droite d'un résultat de recherche : Invité (déjà envoyé) / Ajouté (dans la liste) / Ajouter
  const resultAction = (user: FoundUser) => {
    if (sentIds.includes(user._id)) {
      // opacity: 1 → garde le rose plein de la maquette malgré disabled
      return <Button size="S" icon="check" label="Invité" disabled style={{ opacity: 1 }} />;
    }
    if (toInvite.some((u) => u._id === user._id)) {
      return (
        <Button
          size="S"
          variant="verreRose"
          icon="check"
          label="Ajouté"
          onPress={() => remove(user._id)}
        />
      );
    }
    return (
      <Button size="S" variant="plein" icon="plus" label="Ajouter" onPress={() => add(user)} />
    );
  };

  return (
    <Screen>
      <Header
        title="Inviter"
        subtitle={subtitle}
        right={<Button size="S" variant="verre" label="Terminé" onPress={handleDone} />}
      />

      {/* Lien d'invitation : un appui n'importe où sur le champ copie le lien */}
      <View style={styles.labelRow}>
        <AppText variant="label">Lien d’invitation</AppText>
        {copied && <Badge label="Lien copié" variant="rose" />}
      </View>
      <Pressable
        onPress={copyLink}
        accessibilityRole="button"
        accessibilityLabel={copied ? 'Lien copié' : 'Copier le lien'}
      >
        {/* pointerEvents none : le texte et l'icône ne gardent pas le tap pour eux */}
        <View pointerEvents="none">
          <Field
            icon="link"
            value={inviteLink.replace(/^https?:\/\//, '')}
            editable={false}
            actionIcon={copied ? 'check' : 'copy'}
          />
        </View>
      </Pressable>
      <CoachTarget id="invite.share">
        <Button label="Partager le lien d’invitation" icon="share" onPress={shareLink} />
      </CoachTarget>

      {/* Recherche */}
      <AppText variant="label">Ajouter à la liste d’invitation</AppText>
      <Glass rounded={radius.l}>
        <CoachTarget id="invite.search">
          <SearchBar placeholder="Chercher un nom…" value={query} onChangeText={setQuery} />
        </CoachTarget>
        {/* 5 lignes visibles, les suivantes en faisant défiler */}
        <ScrollView
          style={{
            maxHeight: USER_ROW_HEIGHT * VISIBLE_RESULTS + LIST_PADDING * 2,
          }}
          contentContainerStyle={styles.list}
          nestedScrollEnabled // Android : sinon la liste ne défile pas dans l'écran qui défile déjà
          keyboardShouldPersistTaps="handled" // « Ajouter » marche du premier coup, même clavier ouvert
        >
          {query.trim() !== '' && results.length === 0 && error === '' && (
            <AppText variant="small" style={styles.hint}>
              Aucun résultat.
            </AppText>
          )}
          {results.map((user, i) => (
            <UserRow
              key={user._id}
              firstname={user.firstname}
              lastname={user.lastname}
              avatarUrl={user.avatar?.url}
              index={i}
            >
              {resultAction(user)}
            </UserRow>
          ))}
        </ScrollView>
      </Glass>

      {/* Liste à vérifier avant l'envoi */}
      {toInvite.length > 0 && (
        <>
          <AppText variant="label">Liste d’invitation à envoyer</AppText>
          <Glass rounded={radius.l} style={styles.list}>
            {toInvite.map((user, i) => (
              <UserRow
                key={user._id}
                firstname={user.firstname}
                lastname={user.lastname}
                avatarUrl={user.avatar?.url}
                index={i}
              >
                <Button
                  size="S"
                  variant="verreRose"
                  icon="x"
                  label="Retirer"
                  onPress={() => remove(user._id)}
                />
              </UserRow>
            ))}
          </Glass>
        </>
      )}

      {message !== '' && (
        <AppText variant="small" style={styles.hint}>
          {message}
        </AppText>
      )}
      {error !== '' && (
        <AppText variant="small" style={styles.error}>
          {error}
        </AppText>
      )}

      <CoachTarget id="invite.send">
        <Button
          label="Envoyer les invitations"
          icon="send"
          onPress={sendInvitations}
          loading={loading}
          disabled={toInvite.length === 0}
        />
      </CoachTarget>

      {/* Invitations envoyées : le logo explose par-dessus l'écran, sans fond,
          puis retour sur la page de modif de l'event */}
      <Explosion
        visible={celebrate}
        onFinish={() => {
          setCelebrate(false);
          navigation.navigate('MyEvent', { eventId });
        }}
      />

      {/* 1re visite : bulles d'aide */}
      <CoachMarks screen="invite" steps={inviteTips} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { paddingVertical: LIST_PADDING },
  hint: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 8,
  },
  error: { color: colors.rose, textAlign: 'center' },
});
