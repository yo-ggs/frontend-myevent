import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';
import { useState } from 'react';
import { Alert, Image, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch } from 'react-redux';
import * as ImagePicker from 'expo-image-picker';

import { AppText, Button, Field, Screen } from '../../components/ui';
import { saveSession } from '../../reducers/user';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function SignUpScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);

  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
    });

    if (!result.canceled) {
      setPhoto(result.assets[0]);
    }
  }

  async function handleSignup() {
    if (!firstname.trim() || !lastname.trim() || !email.trim() || !password || !photo) {
      Alert.alert('Inscription', 'Remplis tous les champs et ajoute une photo.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('firstname', firstname.trim());
      formData.append('lastname', lastname.trim());
      formData.append('email', email.trim());
      formData.append('password', password);
      formData.append('photo', new File(photo.uri));

      const response = await fetch(`${BACKEND_URL}/users/signup`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();

      if (!response.ok || !data.result) {
        Alert.alert('Inscription', data.error ?? 'Impossible de créer le compte.');
        return;
      }

      dispatch(saveSession({ user: data.user, token: data.token }));
      navigation.navigate('VerifyEmail', { email: data.user.email });
    } catch (error) {
      console.error(
        'Erreur signup',
        error instanceof Error ? error.message : String(error),
      );
      Alert.alert('Inscription', 'Impossible de terminer la demande.');
    }
  }


return (
  <Screen gap={14}>
    <AppText variant="titleL" style={styles.title}>
      Créer un compte
    </AppText>

    <Field
      placeholder="Prénom"
      accessibilityLabel="Prénom"
      value={firstname}
      onChangeText={setFirstname}
    />

    <Field
      placeholder="Nom"
      accessibilityLabel="Nom"
      value={lastname}
      onChangeText={setLastname}
    />

    <Field
      placeholder="Email"
      accessibilityLabel="Email"
      value={email}
      onChangeText={setEmail}
      keyboardType="email-address"
      autoCapitalize="none"
      autoCorrect={false}
    />

    <Field
      placeholder="Mot de passe"
      accessibilityLabel="Mot de passe"
      value={password}
      onChangeText={setPassword}
      secureTextEntry
    />

    <Button
      label={photo ? 'Changer la photo' : 'Choisir une photo'}
      variant="verre"
      onPress={choosePhoto}
    />

    {photo && (
      <Image
        source={{ uri: photo.uri }}
        style={styles.photo}
        accessibilityLabel="Aperçu de la photo de profil"
      />
    )}

    <Button label="Créer mon compte" onPress={handleSignup} />
    <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
  </Screen>
);
}

const styles = StyleSheet.create({
  title: {
    textAlign: 'center',
    marginBottom: 8,
  },
  photo: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignSelf: 'center',
  },
});