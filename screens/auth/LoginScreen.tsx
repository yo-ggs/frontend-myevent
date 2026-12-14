import { useState } from 'react';
import {
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome } from '@expo/vector-icons';

import { AppText, Button, Field, LogoMark, PasswordField } from '../../components/ui';
import { saveSession } from '../../reducers/user';
import type { AppState } from '../../reducers/app';
import { colors, radius, space } from '../../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Écran 01a « Se connecter » : email + mot de passe → POST /users/signin
export default function LoginScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  // Lien d'invitation ouvert avant la connexion (écran Join)
  const pendingInviteToken = useSelector(
    (state: { app: AppState }) => state.app.value.pendingInviteToken,
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canSubmit = email.trim() !== '' && password !== '' && !loading;

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/users/signin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();

      if (data.result) {
        dispatch(saveSession({ user: data.user, token: data.token }));
        setPassword('');
        // Connexion réussie : toujours l'Accueil.
        // L'onboarding ne dépend pas du compte : il ne s'affiche qu'à la première ouverture de l'app (reducers/app.ts).
        // Lien d'invitation en attente : on le termine (Join par-dessus l'Accueil)
        const routes = pendingInviteToken
          ? [
              { name: 'TabNavigator' },
              { name: 'Join', params: { inviteToken: pendingInviteToken } },
            ]
          : [{ name: 'TabNavigator', params: { screen: 'Home' } }];
        navigation.reset({ index: routes.length - 1, routes } as never);
      } else if (response.status === 403) {
        navigation.navigate('VerifyEmail', { email: email.trim() });
      } else {
        setError(data.error ?? 'Connexion impossible.');
      }
    } catch {
      setError('Impossible de joindre le serveur. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../../assets/background.png')}
      style={styles.fullScreen}
      resizeMode="cover"
    >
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
              {/* Marque */}
              <View style={styles.brand}>
                <LogoMark size={88} />
                <AppText variant="titleXL" style={styles.white}>
                  myEvent
                </AppText>
                <AppText variant="small" style={styles.secondary}>
                  Toutes tes soirées, au même endroit.
                </AppText>
              </View>

              {/* Formulaire */}
              <View style={styles.form}>
                <AppText variant="titleL" style={styles.white}>
                  Se connecter
                </AppText>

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
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                />
                <PasswordField
                  onDark
                  containerStyle={styles.field}
                  placeholder="Mot de passe"
                  accessibilityLabel="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={() => canSubmit && handleLogin()}
                />

                {/* pré-remplit l'email s'il est déjà tapé */}
                <Pressable
                  accessibilityRole="link"
                  hitSlop={8}
                  style={styles.forgot}
                  onPress={() => navigation.navigate('ForgotPassword', { email: email.trim() })}
                >
                  <AppText variant="small" style={styles.link}>
                    Mot de passe oublié ?
                  </AppText>
                </Pressable>

                {error !== '' && (
                  <AppText variant="small" style={styles.error}>
                    {error}
                  </AppText>
                )}

                <Button
                  label="Se connecter"
                  variant="principal"
                  onPress={handleLogin}
                  loading={loading}
                  disabled={!canSubmit}
                />

                {/* Connexion Google : pas encore branchée côté backend */}
                <View style={styles.signupRow}>
                  <AppText variant="small" style={styles.secondary}>
                    Vous n'avez pas de compte ?
                  </AppText>
                  <Pressable
                    accessibilityRole="link"
                    hitSlop={8}
                    onPress={() => navigation.navigate('SignUp')}
                  >
                    <AppText variant="small" style={styles.link}>
                      Créer mon compte
                    </AppText>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </ImageBackground>
  );
}

// Mêmes valeurs que SignUpScreen pour que les deux écrans soient identiques
const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 48,
    paddingHorizontal: space.xl,
    paddingTop: 32,
    paddingBottom: space.xxl,
  },
  brand: { alignItems: 'center', gap: space.s },
  form: { gap: space.s },
  white: { color: colors.white },
  secondary: { color: colors.onPruneSecondary, textAlign: 'center' },
  secondaryLeft: { color: colors.onPruneSecondary },
  field: {
    backgroundColor: 'rgba(86, 56, 90, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderRadius: radius.m,
  },
  error: { color: '#FF91BA', textAlign: 'center' },
  googleButton: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.m,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(28, 16, 34, 0.6)',
  },
  signupRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.xs,
  },
  link: { color: '#FF91BA', textDecorationLine: 'underline' },
  forgot: { alignSelf: 'flex-end' },
});
