import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';

import { AppText, Button, Chip, Glass, Header, Screen, SearchBar } from '../../components/ui';
import UserRow, { USER_ROW_HEIGHT } from '../../components/UserRow';
import EditModal from '../../components/event/EditModal';
import { GuestRow, UserLite } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { useLeaveGuard } from '../../utils/useLeaveGuard';
import { colors, radius } from '../../styles/theme';

// Recherche : 10 résultats au maximum, dont 5 visibles (les autres en faisant défiler)
const MAX_RESULTS = 10;
const VISIBLE_RESULTS = 5;
const LIST_PADDING = 6; // marge en haut et en bas des listes

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Réessaie plus tard.');

// Écran « Coorganisateur », en 3 parties :
// 1. Organisateur et coorganisateurs (+ demandes en attente)
// 2. Ajouter à la liste des coorganisateurs (recherche, organisateur seulement)
// 3. Liste des demandes de coorganisation à envoyer (organisateur seulement)
// Un coorganisateur voit la partie 1 et peut seulement se retirer lui-même.
export default function CoorganisersScreen() {
  const navigation = useNavigation();
  const { eventId, title, visibility } =
    useRoute<RouteProp<RootStackParams, 'Coorganisers'>>().params;
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const myId = useSelector((state: { user: UserState }) => state.user.value.profile?.id);

  const [participants, setParticipants] = useState<GuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserLite[]>([]); // résultats de la recherche en cours
  const [toRequest, setToRequest] = useState<UserLite[]>([]); // « Liste de demandes à envoyer »
  const [transferOpen, setTransferOpen] = useState(false); // fenêtre « Transférer le rôle »
  const [transferTo, setTransferTo] = useState<string | null>(null); // coorganisateur choisi
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const subtitle = `${title} · ${visibility === 'private' ? 'privé' : 'public'}`;

  // ---------- Chargement ----------

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ participants: GuestRow[] }>(
        `/events/${eventId}/participants`,
        { token },
      );
      setParticipants(data.participants);
      setError('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [eventId, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Recherche dès la 1re lettre, 300 ms après la dernière lettre tapée (comme l'écran Inviter)
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    let cancelled = false; // ignore la réponse si l'utilisateur a retapé entre-temps
    const timer = setTimeout(async () => {
      try {
        const data = await apiRequest<{ users: UserLite[] }>(
          `/users/search?q=${encodeURIComponent(q)}`,
          { token },
        );
        if (!cancelled) setResults(data.users.slice(0, MAX_RESULTS));
      } catch (e) {
        if (!cancelled) setError(errorText(e));
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, token]);

  // ---------- Qui est qui ----------

  const organiser = participants.find((p) => p.role === 'organiser');
  const coorganisers = participants.filter((p) => p.role === 'coorganiser');
  const pending = participants.filter((p) => p.coorganiserRequest && p.role !== 'coorganiser');
  const myRole = participants.find((p) => p.user._id === myId && p.status === 'accepted')?.role;
  const isOrganiser = myRole === 'organiser';

  const rowOf = (userId: string) => participants.find((p) => p.user._id === userId);

  // ---------- Actions ----------

  // Retirer un coorganisateur, se retirer soi-même, ou annuler une demande en attente
  const remove = (row: GuestRow) => {
    const isMe = row.user._id === myId;
    const name = `${row.user.firstname} ${row.user.lastname}`;
    const [question, detail] = row.coorganiserRequest
      ? ['Annuler la demande ?', `${name} ne recevra plus la demande de coorganisation.`]
      : isMe
        ? ['Ne plus être coorganisateur ?', 'Tu resteras invité de l’event.']
        : [`Retirer ${name} ?`, `${name} restera invité de l’event.`];

    Alert.alert(question, detail, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/events/${eventId}/coorganisers/${row.user._id}`, {
              token,
              method: 'DELETE',
            });
            // Plus coorganisateur : je n'ai plus accès à la page de modification
            if (isMe) return navigation.navigate('EventDetail', { eventId });
            await load();
          } catch (e) {
            Alert.alert('Action impossible', errorText(e));
          }
        },
      },
    ]);
  };

  // « Transférer le rôle » : il faut au moins un coorganisateur
  const openTransfer = () => {
    if (coorganisers.length === 0) {
      return Alert.alert(
        'Aucun coorganisateur',
        'Nomme d’abord un coorganisateur : c’est à lui que tu pourras transférer ton rôle.',
      );
    }
    setTransferTo(null);
    setTransferOpen(true);
  };

  const confirmTransfer = () => {
    const row = transferTo ? rowOf(transferTo) : undefined;
    if (!row) return;
    const name = `${row.user.firstname} ${row.user.lastname}`;
    Alert.alert(
      'Transférer le rôle ?',
      `${name} recevra une demande pour devenir organisateur. S’il accepte, tu deviendras coorganisateur.`,
      [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Envoyer la demande',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/events/${eventId}/participants/${row.user._id}/role`, {
              token,
              method: 'PUT',
              body: { role: 'organiser' },
            });
            setTransferOpen(false);
            Alert.alert('Demande envoyée', `${name} doit maintenant accepter de devenir organisateur.`);
            await load();
          } catch (e) {
            Alert.alert('Transfert impossible', errorText(e));
          }
        },
      },
      ],
    );
  };

  // Annuler la demande « devenir organisateur » en attente (DELETE /events/:id/organiser-request)
  const cancelOrganiserRequest = (row: GuestRow) => {
    const name = `${row.user.firstname} ${row.user.lastname}`;
    Alert.alert(
      'Annuler la demande ?',
      `${name} ne recevra plus la demande pour devenir organisateur.`,
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Annuler la demande',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/events/${eventId}/organiser-request`, {
                token,
                method: 'DELETE',
              });
              await load();
            } catch (e) {
              Alert.alert('Action impossible', errorText(e));
            }
          },
        },
      ],
    );
  };

  const add = (user: UserLite) => {
    setMessage('');
    setToRequest((list) => (list.some((u) => u._id === user._id) ? list : [...list, user]));
  };

  const removeFromList = (id: string) => setToRequest((list) => list.filter((u) => u._id !== id));

  const sendRequests = async () => {
    setError('');
    setMessage('');
    setSending(true);
    try {
      const data = await apiRequest<{ requested: string[] }>(`/events/${eventId}/coorganisers`, {
        token,
        method: 'POST',
        body: { userIds: toRequest.map((u) => u._id) },
      });
      setToRequest([]);
      setQuery(''); // vide le champ de recherche (les résultats disparaissent avec)
      const count = data.requested.length;
      setMessage(
        count > 1 ? `${count} demandes envoyées.` : count === 1 ? '1 demande envoyée.' : '',
      );
      await load(); // laisse aussi l'écran se mettre à jour (liste vide) avant de partir
      navigation.navigate('MyEvent', { eventId }); // retour sur la page de modif de l'event
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSending(false);
    }
  };

  // Quitter (Terminé, retour, glissement du doigt) avec des demandes non envoyées → confirmation
  useLeaveGuard(
    toRequest.length > 0,
    'Demandes non envoyées',
    `Tu as encore ${toRequest.length} personne(s) dans ta liste de demandes. Elles ne recevront rien si tu quittes.`,
  );
  const handleDone = () => navigation.goBack();

  // ---------- Affichage ----------

  // Bouton à droite d'une ligne de la partie 1
  const memberAction = (row: GuestRow) => {
    if (row.role === 'organiser') {
      return isOrganiser ? (
        <Button size='S' variant='verreRose' label='Transférer le rôle' onPress={openTransfer} />
      ) : null;
    }
    if (row.coorganiserRequest) {
      // Demande en attente : seul l'organisateur peut l'annuler
      return (
        <Button
          size='S'
          variant='verreRose'
          icon={isOrganiser ? 'x' : undefined}
          label='En attente'
          disabled={!isOrganiser}
          onPress={() => remove(row)}
        />
      );
    }
    // Demande « devenir organisateur » en attente : l'organisateur peut l'annuler
    if (row.organiserRequest && isOrganiser) {
      return (
        <Button
          size='S'
          variant='verreRose'
          icon='x'
          label='Annuler la demande'
          onPress={() => cancelOrganiserRequest(row)}
        />
      );
    }
    // Coorganisateur : l'organisateur le retire, un coorganisateur ne retire que lui-même
    const isMe = row.user._id === myId;
    if (!isOrganiser && !isMe) return null;
    return (
      <Button
        size='S'
        variant='verreRose'
        icon='x'
        label={isMe ? 'Me retirer' : 'Retirer'}
        onPress={() => remove(row)}
      />
    );
  };

  // Bouton à droite d'un résultat de recherche (partie 2)
  const resultAction = (user: UserLite) => {
    const row = rowOf(user._id);
    const done = (label: string) => (
      <Button
        size='S'
        variant='verreRose'
        icon='check'
        label={label}
        disabled
        style={{ opacity: 1 }}
      />
    );
    if (row?.role === 'organiser') return done('Organisateur');
    if (row?.role === 'coorganiser') return done('Coorganisateur');
    if (row?.coorganiserRequest) return done('En attente');
    if (toRequest.some((u) => u._id === user._id)) {
      return (
        <Button
          size='S'
          variant='verreRose'
          icon='check'
          label='Ajouté'
          onPress={() => removeFromList(user._id)}
        />
      );
    }
    return (
      <Button size='S' variant='plein' icon='plus' label='Ajouter' onPress={() => add(user)} />
    );
  };

  const members = [...(organiser ? [organiser] : []), ...coorganisers, ...pending];
  const roleLine = (row: GuestRow) =>
    row.role === 'organiser'
      ? 'Organisateur principal'
      : row.coorganiserRequest
        ? 'Coorganisateur · demande envoyée'
        : row.organiserRequest
          ? 'Coorganisateur · demande d’organisateur en attente'
          : 'Coorganisateur';

  return (
    <Screen>
      <Header
        title='Coorganisateur'
        marquee
        subtitle={subtitle}
        right={
          <Button size='S' variant='verre' label='Terminé' onPress={handleDone} />
        }
      />

      {/* 1. Organisateur et coorganisateurs */}
      <AppText variant='label'>Organisateur et coorganisateurs</AppText>
      <Glass rounded={radius.l} style={styles.list}>
        {loading ? (
          <ActivityIndicator color={colors.rose} accessibilityLabel='Chargement' />
        ) : (
          members.map((row, i) => (
            <UserRow
              key={row._id}
              firstname={row.user.firstname}
              lastname={row.user.lastname}
              avatarUrl={row.user.avatar?.url}
              subtitle={roleLine(row)}
              index={i}
            >
              {memberAction(row)}
            </UserRow>
          ))
        )}
      </Glass>

      {!loading && !isOrganiser && (
        <AppText variant='small' style={styles.hint}>
          Seul l’organisateur peut ajouter ou retirer des coorganisateurs.
        </AppText>
      )}

      {isOrganiser && (
        <>
          {/* 2. Recherche */}
          <AppText variant='label'>Ajouter à la liste des coorganisateurs</AppText>
          <Glass rounded={radius.l}>
            <SearchBar placeholder='Chercher un nom…' value={query} onChangeText={setQuery} />
            <ScrollView
              style={{ maxHeight: USER_ROW_HEIGHT * VISIBLE_RESULTS + LIST_PADDING * 2 }}
              contentContainerStyle={styles.list}
              nestedScrollEnabled // Android : sinon la liste ne défile pas dans l'écran qui défile déjà
              keyboardShouldPersistTaps='handled'
            >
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

          {/* 3. Demandes à envoyer */}
          {toRequest.length > 0 && (
            <>
              <AppText variant='label'>Liste de demandes de coorganisation à envoyer</AppText>
              <Glass rounded={radius.l} style={styles.list}>
                {toRequest.map((user, i) => (
                  <UserRow
                    key={user._id}
                    firstname={user.firstname}
                    lastname={user.lastname}
                    avatarUrl={user.avatar?.url}
                    index={i}
                  >
                    <Button
                      size='S'
                      variant='verreRose'
                      icon='x'
                      label='Retirer'
                      onPress={() => removeFromList(user._id)}
                    />
                  </UserRow>
                ))}
              </Glass>
            </>
          )}
        </>
      )}

      {message !== '' && (
        <AppText variant='small' style={styles.hint}>
          {message}
        </AppText>
      )}
      {error !== '' && (
        <AppText variant='small' style={styles.error}>
          {error}
        </AppText>
      )}

      {isOrganiser && (
        <Button
          label='Envoyer les demandes'
          icon='send'
          onPress={sendRequests}
          loading={sending}
          disabled={toRequest.length === 0}
        />
      )}

      {/* Choisir à quel coorganisateur transférer le rôle d'organisateur */}
      <EditModal
        visible={transferOpen}
        title='Transférer le rôle'
        onClose={() => setTransferOpen(false)}
        onSave={confirmTransfer}
      >
        <AppText variant='small'>
          Choisis le coorganisateur qui deviendra organisateur. Tu resteras coorganisateur.
        </AppText>
        <View style={styles.chips}>
          {coorganisers.map((row) => (
            <Chip
              key={row._id}
              label={`${row.user.firstname} ${row.user.lastname}`}
              active={transferTo === row.user._id}
              onPress={() => setTransferTo(row.user._id)}
            />
          ))}
        </View>
      </EditModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: LIST_PADDING },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { color: colors.textSecondary, textAlign: 'center', paddingVertical: 8 },
  error: { color: colors.rose, textAlign: 'center' },
});
