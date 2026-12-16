import { useEffect, useState } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Explosion, Field, LogoMark } from '../../components/ui';
import { colors, fonts, space } from '../../styles/theme';
import { useDispatch, useSelector } from 'react-redux';
import { updateEmail, updateProfile, type UserState } from '../../reducers/user';
import type { AppState } from '../../reducers/app';

import { apiRequest, ApiError } from '../../utils/api';
// Intervalle entre deux vérifications de isVerified auprès du backend
const POLLING_DELAY_MS = 3000;

type VerifyEmailRoute = RouteProp<{ VerifyEmail: { email: string } }, 'VerifyEmail'>;

export default function VerifyEmailScreen() {
  const navigation = useNavigation();
  const route = useRoute<VerifyEmailRoute>();
  const dispatch = useDispatch();
  const [email, setEmail] = useState(route.params?.email ?? '');
  // Adresse qui a reçu le dernier lien (change si on corrige l'adresse puis renvoie)
  const [sentTo, setSentTo] = useState(route.params?.email ?? '');

  // Token de connexion enregistré au signup (reducers/user)
  const token = useSelector((state: { user: UserState }) => state.user.value.token);
  const firstname = useSelector(
    (state: { user: UserState }) => state.user.value.profile?.firstname,
  );
  // Lien d'invitation ouvert avant l'inscription (écran Join)
  const pendingInviteToken = useSelector(
    (state: { app: AppState }) => state.app.value.pendingInviteToken,
  );
  // E-mail validé : explosion de confettis, puis l'Accueil (voir <Explosion />)
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false); // renvoi en cours : roue d'attente sur le bouton

  // Polling : toutes les 3 secondes, demande au backend (GET /users/me) si le compte est validé.
  // Dès que l'utilisateur a cliqué sur le lien de l'e-mail, isVerified passe à true
  // et l'app affiche les confettis puis l'Accueil (l'onboarding, lui, ne s'affiche qu'à la première ouverture).
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const data = await apiRequest<{ user: { isVerified: boolean } }>('/users/me', { token });
        if (data.user.isVerified) {
          clearInterval(interval); // on arrête de vérifier
          setVerified(true);
        }
      } catch (error) {
        // Serveur injoignable : on réessaiera au prochain tour
      }
    }, POLLING_DELAY_MS);

    // Nettoyage : arrête le compteur quand on quitte l'écran
    return () => clearInterval(interval);
  }, [token]);

  // Renvoie un nouvel e-mail (POST /users/resend-email) : l'ancien lien ne fonctionne plus.
  // On envoie l'adresse du champ : si elle a été corrigée, le backend remplace celle du compte.
  const handleResend = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ email: string }>('/users/resend-email', {
        method: 'POST',
        token,
        body: { email: email.trim() },
      });
      setSentTo(data.email);
      dispatch(updateEmail(data.email));
      dispatch(updateProfile({ email: data.email }));
      Alert.alert('E-mail', `Un nouveau lien a été envoyé à ${data.email}.`);
    } catch (error) {
      if (error instanceof ApiError) Alert.alert('E-mail', error.message);
      else Alert.alert('Erreur', 'Impossible de joindre le serveur.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* En-tête : logo + nom + slogan */}
          <View style={styles.header}>
            <LogoMark size={88} />
            <AppText variant="titleXL" style={styles.brand}>
              myEvent
            </AppText>
            <AppText variant="small" style={styles.tagline}>
              Toutes tes soirées, au même endroit.
            </AppText>
          </View>

          {/* Espace réservé à l'illustration (ville + soleil) */}
          <View style={styles.spacer} />

          {/* Panneau du bas */}
          <View style={styles.panel}>
            <AppText variant="titleL" style={styles.title}>
              Vérifiez vos e-mails
            </AppText>

            <AppText style={styles.body}>
              Un lien de validation vient d'être envoyé à {sentTo}. Cliquez dessus pour activer
              votre compte.
            </AppText>

            <AppText variant="small" style={styles.hint}>
              Rien reçu ? Vérifiez votre adresse :
            </AppText>

            <View style={styles.form}>
              <Field
                onDark
                value={email}
                onChangeText={setEmail}
                placeholder="Adresse email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
              />
              <Button label="Renvoyer l'e-mail" onPress={handleResend} loading={loading} />
            </View>

            <View style={styles.footer}>
              <AppText variant="small" style={styles.footerText}>
                E-mail validé ?{' '}
              </AppText>
              <Text
                style={styles.link}
                accessibilityRole="link"
                onPress={() => navigation.navigate('Login' as never)}
              >
                Se connecter
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Compte validé : explosion plein écran avec un mot de bienvenue, puis l'Accueil */}
      <Explosion
        visible={verified}
        withBackground
        title={firstname ? `Bienvenue ${firstname}` : 'Bienvenue'}
        message="Prêt pour ton premier event ? C'est parti !"
        onFinish={() => {
          // Lien d'invitation en attente : on le termine (Join par-dessus l'Accueil)
          const routes = pendingInviteToken
            ? [
                { name: 'TabNavigator' },
                { name: 'Join', params: { inviteToken: pendingInviteToken } },
              ]
            : [{ name: 'TabNavigator', params: { screen: 'Home' } }];
          navigation.reset({ index: routes.length - 1, routes } as never);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    // Couleur provisoire en attendant le fond dégradé + illustration
    backgroundColor: colors.solid,
  },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    paddingBottom: space.xxl,
  },
  header: {
    alignItems: 'center',
    gap: space.s,
  },
  brand: {
    color: colors.white,
    marginTop: space.s,
  },
  tagline: {
    color: colors.white,
    textAlign: 'center',
  },
  spacer: {
    flex: 1,
    minHeight: 200,
  },
  panel: {
    gap: space.m,
  },
  title: {
    color: colors.white,
  },
  body: {
    color: colors.white,
  },
  hint: {
    color: colors.onPruneSecondary,
    marginTop: space.xs,
  },
  form: {
    gap: space.l,
    marginTop: space.xs,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: space.s,
  },
  footerText: {
    color: colors.white,
  },
  link: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.rose,
    textDecorationLine: 'underline',
  },
});
