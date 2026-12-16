import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import { AppText, Avatar, Button, Field, Prune, Screen, PasswordField } from '../components/ui';
import EditModal from '../components/event/EditModal';
import { logout, updateProfile, type UserState } from '../reducers/user';
import { resetTips } from '../reducers/app';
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

  // Adresse en attente de validation (renvoyée par GET /users/me)
  const [pendingEmail, setPendingEmail] = useState('');

  // Recharge les compteurs et l'adresse email depuis le back
  const loadMe = useCallback(() => {
    apiRequest<{
      stats: { created: number; participations: number };
      user?: { email: string; pendingEmail?: string };
    }>('/users/me', { token })
      .then((data) => {
        if (data.stats) setStats(data.stats);
        if (data.user) {
          setPendingEmail(data.user.pendingEmail ?? '');
          // si le lien a été validé depuis, l'adresse a changé : on met Redux à jour
          dispatch(updateProfile({ email: data.user.email }));
        }
      })
      .catch(() => {}); // si le back ne répond pas, on garde les valeurs affichées
  }, [token]);

  // À chaque arrivée sur l'onglet Profil
  useFocusEffect(loadMe);

  // Au retour dans l'app (ex. après avoir cliqué sur le lien dans sa boîte mail)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') loadMe();
    });
    return () => subscription.remove(); // on arrête d'écouter quand l'écran disparaît
  }, [loadMe]);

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

  // Modale « Modifier mon adresse email »
  const [emailVisible, setEmailVisible] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');

  function openEmail() {
    setNewEmail('');
    setEmailPassword('');
    setError('');
    setEmailVisible(true);
  }

  async function handleSaveEmail() {
    setSaving(true);
    try {
      const data = await apiRequest<{ pendingEmail: string }>('/users/me/email', {
        token,
        method: 'PUT',
        body: { newEmail, password: emailPassword },
      });
      setPendingEmail(data.pendingEmail);
      setEmailVisible(false);
      Alert.alert(
        'Vérifie ta boîte mail',
        `Un lien a été envoyé à ${data.pendingEmail}. Ton adresse actuelle reste active jusqu'à la validation.`,
      );
    } catch (e) {
      setError((e as Error).message); // ex. « Cet email est déjà utilisé. »
    }
    setSaving(false);
  }

  // Modale « Supprimer mon compte »
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  function openDelete() {
    setDeletePassword('');
    setError('');
    setDeleteVisible(true);
  }

  async function handleDeleteAccount() {
    setSaving(true);
    try {
      await apiRequest('/users/me', {
        token,
        method: 'DELETE',
        body: { password: deletePassword },
      });
      setSaving(false);
      setDeleteVisible(false);
      // le compte n'existe plus : on déconnecte l'appareil, comme « Se déconnecter »
      dispatch(logout());
      navigation.reset({ index: 0, routes: [{ name: 'Explore' as never }] });
      Alert.alert('Compte supprimé', 'Ton compte et tes données ont bien été supprimés.');
    } catch (e) {
      setError((e as Error).message); // ex. « Mot de passe incorrect. »
      setSaving(false);
    }
  }

  // Demande confirmation avant de déconnecter
  function confirmLogout() {
    Alert.alert('Se déconnecter', 'Tu veux vraiment te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: handleLogout },
    ]);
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
        <PasswordField
          placeholder="Mot de passe actuel"
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <PasswordField
          placeholder="Nouveau mot de passe"
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <PasswordField
          placeholder="Confirmer le nouveau mot de passe"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
        {error ? <AppText variant="small">{error}</AppText> : null}
      </EditModal>
      <EditModal
        visible={deleteVisible}
        title="Supprimer mon compte"
        saveLabel="Supprimer"
        onClose={() => setDeleteVisible(false)}
        onSave={handleDeleteAccount}
        saving={saving}
      >
        <AppText variant="small">
          Cette action est définitive. Ton compte, tes publications et tes messages seront
          supprimés, ainsi que les events que tu organises (pour tous leurs invités).
        </AppText>
        <PasswordField
          placeholder="Mot de passe"
          value={deletePassword}
          onChangeText={setDeletePassword}
        />
        {error ? <AppText variant="small">{error}</AppText> : null}
      </EditModal>
      <EditModal
        visible={emailVisible}
        title="Modifier mon adresse email"
        saveLabel="Confirmer"
        onClose={() => setEmailVisible(false)}
        onSave={handleSaveEmail}
        saving={saving}
      >
        {/* demande déjà en cours : on le rappelle, mais on peut en faire une nouvelle */}
        {pendingEmail ? (
          <AppText variant="small">
            Un lien a été envoyé à {pendingEmail}. Ton adresse actuelle reste active jusqu'à la
            validation.
          </AppText>
        ) : null}
        <Field
          placeholder="Nouvelle adresse email"
          value={newEmail}
          onChangeText={setNewEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <PasswordField
          placeholder="Mot de passe"
          value={emailPassword}
          onChangeText={setEmailPassword}
        />
        {error ? <AppText variant="small">{error}</AppText> : null}
      </EditModal>
      <Screen withTabBar>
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

        <Button label="Modifier mon adresse email" variant="verre" icon="at" onPress={openEmail} />
        <Button
          label="Modifier mon mot de passe"
          variant="verre"
          icon="key"
          onPress={openPassword}
        />
        <Button
          label="Confidentialité"
          variant="verre"
          icon="lock"
          onPress={() => navigation.navigate('Privacy')}
        />
        {/* Les bulles d'aide de chaque écran reviendront à la prochaine visite */}
        <Button
          label="Revoir les explications"
          variant="verre"
          icon="sparkle"
          onPress={() => {
            dispatch(resetTips());
            Alert.alert('C’est noté', 'Les explications s’afficheront à nouveau sur chaque écran.');
          }}
        />
        <Button
          label="Supprimer mon compte"
          variant="verreRose"
          icon="shield"
          onPress={openDelete}
        />
        <Button label="Se déconnecter" variant="verre" icon="logout" onPress={confirmLogout} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 30, marginBottom: space.s }, // même hauteur que le titre de l'Accueil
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
