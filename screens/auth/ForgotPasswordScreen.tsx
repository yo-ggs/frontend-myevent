import { useState } from 'react';
import {
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { AppText, Button, Field, LogoMark } from '../../components/ui';
import type { RootStackParams } from '../../types/navigation';
import { colors, radius, space } from '../../styles/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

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
      const response = await fetch(`${BACKEND_URL}/users/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();

      if (data.result) {
        setSent(true);
      } else {
        setError(data.error ?? "L'e-mail n'a pas pu être envoyé.");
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
              </View>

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
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </ImageBackground>
  );
}

// Mêmes valeurs que LoginScreen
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
