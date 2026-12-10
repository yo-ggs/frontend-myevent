import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { AppText, Avatar, Button, Field, Prune, Screen } from '../components/ui';
import EditModal from '../components/event/EditModal';
import { logout, updateProfile, type UserState } from '../reducers/user';
import { apiRequest } from '../utils/api';
import { colors, radius, space } from '../styles/theme';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  // Nom, email et avatar sont déjà dans Redux depuis la connexion
  const { profile, token } = useSelector((state: { user: UserState }) => state.user.value);
  const [stats, setStats] = useState({ created: 0, participations: 0 });

  // Les compteurs viennent du back
  useEffect(() => {
    apiRequest<{ stats: { created: number; participations: number } }>('/users/me', { token })
      .then((data) => {
        if (data.stats) setStats(data.stats);
      })
      .catch(() => {}); // si le back ne répond pas, on garde 00
  }, [token]);

  const fullName = profile ? `${profile.firstname} ${profile.lastname}` : '';

  // Modale « Modifier »
  const [editVisible, setEditVisible] = useState(false);
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openEdit() {
    // pré-remplit avec les valeurs actuelles
    setFirstname(profile?.firstname ?? '');
    setLastname(profile?.lastname ?? '');
    setError('');
    setEditVisible(true);
  }

  async function handleSaveProfile() {
    setSaving(true);
    try {
      const data = await apiRequest<{ user: { firstname: string; lastname: string } }>(
        '/users/me',
        {
          token,
          method: 'PUT',
          body: { firstname, lastname },
        },
      );
      dispatch(updateProfile(data.user));
      setEditVisible(false);
    } catch (e) {
      setError((e as Error).message); // message du back, ex. « Prénom et nom obligatoires. »
    }
    setSaving(false);
  }

  async function handleLogout() {
    try {
      // invalide le token côté back
      await apiRequest('/users/signout', { token, method: 'POST' });
    } catch {
      // si le back ne répond pas, on déconnecte quand même l'appareil
    }
    dispatch(logout());
    navigation.reset({ index: 0, routes: [{ name: 'Explore' as never }] });
  }

  return (
    <>
      <EditModal
        visible={editVisible}
        title="Modifier mon profil"
        saveLabel="Confirmer"
        onClose={() => setEditVisible(false)}
        onSave={handleSaveProfile}
        saving={saving}
      >
        <Field placeholder="Prénom" value={firstname} onChangeText={setFirstname} />
        <Field placeholder="Nom" value={lastname} onChangeText={setLastname} />
        {error ? <AppText variant="small">{error}</AppText> : null}
      </EditModal>
      <Screen withTabBar scroll={false}>
        <AppText variant="titleXL" style={styles.title}>
          Profil
        </AppText>

        <View style={styles.identity}>
          <Avatar name={fullName || '?'} uri={profile?.avatar?.url} size={80} />
          <View style={{ flex: 1 }}>
            <AppText variant="cardTitle" style={styles.name}>
              {fullName}
            </AppText>
            <AppText variant="micro">{profile?.email}</AppText>
          </View>

          <Button label="Modifier" variant="verre" size="S" onPress={openEdit} />
        </View>

        <View style={styles.stats}>
          <View style={[styles.statTile, { backgroundColor: colors.rose }]}>
            <AppText variant="number" style={{ color: colors.onRose }}>
              {String(stats.created).padStart(2, '0')}
            </AppText>
            <AppText variant="small" style={{ color: colors.onRose }}>
              events créés
            </AppText>
          </View>
          <Prune rounded={radius.l} style={styles.statTile}>
            <AppText variant="number" style={{ color: colors.rose }}>
              {String(stats.participations).padStart(2, '0')}
            </AppText>
            <AppText variant="small" style={{ color: colors.onPruneSecondary }}>
              participations
            </AppText>
          </Prune>
        </View>

        <Button label="Modifier mon adresse email" variant="verre" icon="at" />
        <Button label="Modifier mon mot de passe" variant="verre" icon="key" />
        <Button label="Supprimer mon compte" variant="verreRose" icon="shield" />
        <Button label="Se déconnecter" variant="verre" icon="logout" onPress={handleLogout} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: space.xl, marginBottom: space.s },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  name: { fontSize: 18, lineHeight: 22 },
  stats: { flexDirection: 'row', gap: space.m },
  statTile: {
    flex: 1,
    height: 90,
    borderRadius: radius.l,
    padding: space.l,
    justifyContent: 'space-between',
  },
});
