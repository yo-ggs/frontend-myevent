import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import AuthLayout from '../../components/AuthLayout';

import { AppText, Button, Field } from '../../components/ui';
import type { RootStackParams } from '../../types/navigation';
import { colors, radius, space } from '../../styles/theme';

import { apiRequest, ApiError } from '../../utils/api';

type ForgotPasswordRoute = RouteProp<RootStackParams, 'ForgotPassword'>;

// Écran « Mot de passe oublié » (depuis « Se connecter ») : email → POST /users/forgot-password
// Le lien reçu par e-mail ouvre un formulaire dans le navigateur (page du backend).
export default function ForgotPasswordScreen() {
  const navigation = useNavigation();
  const route = useRoute<ForgotPasswordRoute>();

  // pré-rempli avec l'email déjà tapé sur l'écran « Se connecter »
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canSubmit = email.trim() !== '' && !loading;

  const handleSend = async () => {
    setError('');
    setLoading(true);
    try {
      await apiRequest('/users/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
        fallback: "L'e-mail n'a pas pu être envoyé.",
      });
      setSent(true);
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Impossible de joindre le serveur. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout showTagline={false}>
      <View style={styles.form}>
        <AppText variant="titleL" style={styles.white}>
          Mot de passe oublié
        </AppText>

        {sent ? (
          // Même message que l'adresse existe ou non (le backend ne le révèle pas)
          <AppText style={styles.white}>
            Si un compte existe pour {email.trim()}, tu vas recevoir un e-mail avec un lien
            pour choisir un nouveau mot de passe. Il est valable 1 h.
          </AppText>
        ) : (
          <>
            <AppText variant="small" style={styles.secondary}>
              Entre ton adresse email : on t'envoie un lien pour choisir un nouveau mot de
              passe.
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
              returnKeyType="send"
              onSubmitEditing={() => canSubmit && handleSend()}
            />

            {error !== '' && (
              <AppText variant="small" style={styles.error}>
                {error}
              </AppText>
            )}

            <Button
              label="Envoyer le lien"
              variant="principal"
              onPress={handleSend}
              loading={loading}
              disabled={!canSubmit}
            />
          </>
        )}

        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          style={styles.back}
          onPress={() => navigation.goBack()}
        >
          <AppText variant="small" style={styles.link}>
            Retour à la connexion
          </AppText>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.s },
  white: { color: colors.white },
  secondary: { color: colors.onPruneSecondary },
  field: {
    backgroundColor: 'rgba(86, 56, 90, 0.82)',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderRadius: radius.m,
  },
  error: { color: '#FF91BA', textAlign: 'center' },
  back: { alignSelf: 'center', marginTop: space.s },
  link: { color: '#FF91BA', textDecorationLine: 'underline' },
});
