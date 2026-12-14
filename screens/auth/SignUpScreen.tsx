import { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import { AppText, Button, Field, Icon, LogoMark, PasswordField } from '../../components/ui';
import { saveSession } from '../../reducers/user';
import { colors, radius, space } from '../../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function SignUpScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loading, setLoading] = useState(false); // requête en cours : roue d'attente sur le bouton

  async function choosePhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
    });

    if (!result.canceled) {
      setPhoto(result.assets[0]);
    }
  }

  async function handleSignup() {
    if (!firstname.trim() || !lastname.trim() || !email.trim() || !password) {
      Alert.alert('Inscription', 'Remplis tous les champs obligatoires.');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('firstname', firstname.trim());
      formData.append('lastname', lastname.trim());
      formData.append('email', email.trim());
      formData.append('password', password);
      if (photo) {
        formData.append('photo', new File(photo.uri));
      }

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
      // Les confettis viendront après la validation de l'e-mail (VerifyEmailScreen)
      navigation.navigate('VerifyEmail', { email: data.user.email });
    } catch (error) {
      console.error('Erreur signup', error instanceof Error ? error.message : String(error));
      Alert.alert('Inscription', 'Impossible de terminer la demande.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.fullScreen}>
      <Image
        source={require('../../assets/background.png')}
        style={styles.backgroundImage}
        resizeMode="cover"
        accessible={false}
      />
      <LinearGradient
        colors={['#27173588', '#361C408F', '#1C1022F5']}
        locations={[0, 0.4, 1]}
        style={styles.fullScreen}
      >
        <SafeAreaView style={styles.fullScreen}>
          <KeyboardAvoidingView
            style={styles.fullScreen}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              style={styles.fullScreen}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.brand}>
                <LogoMark size={88} />
                <AppText variant="titleXL" style={styles.white}>
                  myEvent
                </AppText>
                <AppText variant="small" style={styles.secondary}>
                  Toutes tes soirées, au même endroit.
                </AppText>
              </View>

              <View style={styles.form}>
                <AppText variant="titleL" style={styles.white}>
                  Créer un compte
                </AppText>

                <Pressable style={styles.photoRow} accessibilityRole="button" onPress={choosePhoto}>
                  <View style={styles.photoCircle}>
                    {photo ? (
                      <Image
                        source={{ uri: photo.uri }}
                        style={styles.photo}
                        accessibilityLabel="Aperçu de la photo de profil"
                      />
                    ) : (
                      <Icon name="image" size={20} color={colors.white} />
                    )}
                  </View>

                  <AppText variant="small" style={styles.photoLabel}>
                    {photo ? 'Changer la photo' : 'Ajouter une photo (facultatif)'}
                  </AppText>
                  <Icon name="edit" size={16} color={colors.white} />
                </Pressable>

                <Field
                  onDark
                  containerStyle={styles.field}
                  placeholder="Prénom"
                  accessibilityLabel="Prénom"
                  value={firstname}
                  onChangeText={setFirstname}
                />
                <Field
                  onDark
                  containerStyle={styles.field}
                  placeholder="Nom"
                  accessibilityLabel="Nom"
                  value={lastname}
                  onChangeText={setLastname}
                />
                <Field
                  onDark
                  containerStyle={styles.field}
                  placeholder="Adresse email"
                  accessibilityLabel="Adresse email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <PasswordField
                  onDark
                  containerStyle={styles.field}
                  placeholder="Mot de passe"
                  accessibilityLabel="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                />

                <Button
                  label="Créer mon compte"
                  variant="principal"
                  onPress={handleSignup}
                  loading={loading}
                />

                <AppText variant="small" style={styles.secondary}>
                  En créant un compte, tu acceptes notre{' '}
                  <AppText
                    variant="small"
                    style={styles.loginLink}
                    accessibilityRole="link"
                    onPress={() => navigation.navigate('Privacy')}
                  >
                    politique de confidentialité
                  </AppText>
                  .
                </AppText>

                <View style={styles.loginRow}>
                  <AppText variant="small" style={styles.secondary}>
                    Vous avez déjà un compte ?
                  </AppText>
                  <Pressable
                    accessibilityRole="link"
                    hitSlop={8}
                    onPress={() => navigation.navigate('Login')}
                  >
                    <AppText variant="small" style={styles.loginLink}>
                      Se connecter
                    </AppText>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}
const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 48,
    paddingHorizontal: space.xl,
    paddingTop: 32,
    paddingBottom: space.xxl,
  },
  brand: {
    alignItems: 'center',
    gap: space.s,
  },
  form: {
    gap: space.s,
  },
  white: {
    color: colors.white,
  },
  secondary: {
    color: colors.onPruneSecondary,
    textAlign: 'center',
  },
  field: {
    backgroundColor: 'rgba(86, 56, 90, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderRadius: radius.m,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  photoCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.onPruneSecondary,
    backgroundColor: colors.pruneCell,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoLabel: {
    flex: 1,
    color: colors.onPruneSecondary,
  },
  loginRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.xs,
  },
  loginLink: {
    color: '#FF91BA',
    textDecorationLine: 'underline',
  },
});
