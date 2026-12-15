import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import AuthLayout from '../../components/AuthLayout';

import { AppText, Button, Field, PasswordField } from '../../components/ui';
import { saveSession } from '../../reducers/user';
import type { AppState } from '../../reducers/app';
import { colors, radius, space } from '../../styles/theme';

import { apiRequest, ApiError } from '../../utils/api';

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
      const data = await apiRequest<Parameters<typeof saveSession>[0]>('/users/signin', {
        method: 'POST',
        body: { email: email.trim(), password },
        fallback: 'Connexion impossible.',
      });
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
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        navigation.navigate('VerifyEmail', { email: email.trim() });
      } else {
        setError(error instanceof ApiError ? error.message : 'Impossible de joindre le serveur. Vérifie ta connexion.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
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
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.s },
  white: { color: colors.white },
  secondary: { color: colors.onPruneSecondary, textAlign: 'center' },
  field: {
    backgroundColor: 'rgba(86, 56, 90, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderRadius: radius.m,
  },
  error: { color: '#FF91BA', textAlign: 'center' },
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
