import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { AppText, Avatar, Button, Chip, Glass, Header, Screen } from '../../components/ui';
import { GuestRow, ParticipationStatus } from '../../types/event';
import { RootStackParams } from '../../types/navigation';
import { UserState } from '../../reducers/user';
import { apiRequest } from '../../utils/api';
import { colors, radius } from '../../styles/theme';

// Les 3 onglets de la liste, dans l'ordre de la maquette
const FILTERS: { status: ParticipationStatus; label: string; empty: string }[] = [
  {
    status: 'accepted',
    label: 'Participe',
    empty: 'Personne n’a encore confirmé sa participation.',
  },
  {
    status: 'declined',
    label: 'Participe pas',
    empty: 'Personne n’a dit qu’il ne participait pas.',
  },
  { status: 'invited', label: 'En attente', empty: 'Aucune invitation en attente.' },
];

// Couleur de l'avatar, en alternance comme sur la maquette
const AVATAR_COLORS = ['rose', 'prune', 'verre'] as const;

// Écran « Les invités » : la liste des participants d'un event selon leur statut.
// Ouvert depuis la barre « Les invités » du détail (5a). GET /events/:id/participants.
export default function GuestListScreen() {
  const { params } = useRoute<RouteProp<RootStackParams, 'Guests'>>();
  const token = useSelector((state: { user: UserState }) => state.user.value.token);

  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [filter, setFilter] = useState<ParticipationStatus>('accepted');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await apiRequest<{ participants: GuestRow[] }>(
        `/events/${params.eventId}/participants`,
        { token },
      );
      setGuests(data.participants);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger la liste des invités.');
    } finally {
      setLoading(false);
    }
  }, [params.eventId, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // En-tête : « Rooftop d'hiver · privé »
  const subtitle = [
    params.title,
    params.visibility ? (params.visibility === 'private' ? 'privé' : 'public') : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const current = FILTERS.find((f) => f.status === filter)!;
  const visible = guests.filter((g) => g.status === filter);

  return (
    <Screen gap={16}>
      <Header title="Les invités" subtitle={subtitle || undefined} />

      {/* Filtres par statut, avec le nombre de personnes dans chacun (0 compris) dans un petit
          rond, comme les notifs : on voit les 3 d'un coup d'œil. Pendant le chargement, pas de rond. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FILTERS.map((f) => {
          const count = guests.filter((g) => g.status === f.status).length;
          return (
            <Chip
              key={f.status}
              label={f.label}
              count={loading || error ? undefined : count}
              active={filter === f.status}
              onPress={() => setFilter(f.status)}
            />
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.rose} accessibilityLabel="Chargement des invités" />
      ) : error ? (
        <View style={{ gap: 12, alignItems: 'center' }}>
          <AppText variant="body" style={{ textAlign: 'center' }}>
            {error}
          </AppText>
          <Button
            label="Réessayer"
            size="S"
            onPress={() => {
              setLoading(true);
              load();
            }}
          />
        </View>
      ) : visible.length === 0 ? (
        <AppText variant="small" style={{ color: colors.textSecondary }}>
          {current.empty}
        </AppText>
      ) : (
        <Glass rounded={radius.l} style={{ paddingVertical: 6, paddingHorizontal: 12 }}>
          {visible.map((g, index) => {
            const name = `${g.user.firstname} ${g.user.lastname}`;
            return (
              <View
                key={g._id}
                accessibilityLabel={name}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}
              >
                <Avatar
                  name={name}
                  uri={g.user.avatar?.url}
                  size={34}
                  color={AVATAR_COLORS[index % AVATAR_COLORS.length]}
                />
                <AppText variant="cardTitle" style={{ flex: 1 }} numberOfLines={1}>
                  {name}
                </AppText>
              </View>
            );
          })}
        </Glass>
      )}
    </Screen>
  );
}
