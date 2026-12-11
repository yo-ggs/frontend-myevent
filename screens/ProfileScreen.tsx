import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { AppText, Avatar, Button, Field, Prune, Screen } from '../components/ui';
import EditModal from '../components/event/EditModal';
import { logout, updateProfile, type UserState } from '../reducers/user';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { apiRequest, BACKEND_URL } from '../utils/api';
import { colors, radius, space } from '../styles/theme';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  // Nom, email et avatar sont déjà dans Redux depuis la connexion
  const { profile, token } = useSelector((state: { user: UserState }) => state.user.value);
  const [stats, setStats] = useState({ created: 0, participations: 0 });
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);

  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1], // photo carrée pour l'avatar rond
      quality: 0.8,
    });
    if (!result.canceled) {
      setPhoto(result.assets[0]);
    }
  }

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
    setPhoto(null);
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
      // si une nouvelle photo a été choisie : envoi en formulaire (comme à l'inscription)
      if (photo) {
        const formData = new FormData();
        formData.append('photo', new File(photo.uri));
        const response = await expoFetch(`${BACKEND_URL}/users/me/avatar`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const avatarData = await response.json().catch(() => null);
        if (!response.ok || !avatarData?.result) {
          throw new Error(avatarData?.error ?? 'Photo non envoyée.');
        }
        dispatch(updateProfile(avatarData.user));
      }
      setEditVisible(false);
    } catch (e) {
      setError((e as Error).message); // message du back, ex. « Prénom et nom obligatoires. »
    }
    setSaving(false);
  }

  // Modale « Modifier mon mot de passe »
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  function openPassword() {
    // champs vides à chaque ouverture
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setPasswordVisible(true);
  }

  async function handleSavePassword() {
    // vérifié dans l'app seulement : le back ne reçoit pas la confirmation
    if (newPassword !== confirmPassword) {
      setError('Les deux nouveaux mots de passe ne sont pas identiques.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/users/me/password', {
        token,
        method: 'PUT',
        body: { currentPassword, newPassword },
      });
      setPasswordVisible(false);
      Alert.alert('Mot de passe modifié', 'Ton nouveau mot de passe est enregistré.');
    } catch (e) {
      setError((e as Error).message); // ex. « Mot de passe actuel incorrect. »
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
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={fullName || '?'} uri={photo?.uri ?? profile?.avatar?.url} size={80} />
          <Button label="Changer la photo" variant="verre" size="S" onPress={choosePhoto} />
        </View>
        <Field placeholder="Prénom" value={firstname} onChangeText={setFirstname} />
        <Field placeholder="Nom" value={lastname} onChangeText={setLastname} />
        {error ? <AppText variant="small">{error}</AppText> : null}
      </EditModal>
      <EditModal
        visible={passwordVisible}
        title="Modifier mon mot de passe"
        saveLabel="Confirmer"
        onClose={() => setPasswordVisible(false)}
        onSave={handleSavePassword}
        saving={saving}
      >
        <Field
          placeholder="Mot de passe actuel"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
        />
        <Field
          placeholder="Nouveau mot de passe"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />
        <Field
          placeholder="Confirmer le nouveau mot de passe"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />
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
        <Button
          label="Modifier mon mot de passe"
          variant="verre"
          icon="key"
          onPress={openPassword}
        />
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
