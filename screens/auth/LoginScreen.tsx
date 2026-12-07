import { useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { useDispatch } from "react-redux";
import { AppText, Button, Field, Screen } from "../../components/ui";
import { login } from "../../reducers/user";
import { colors } from "../../styles/theme";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Écran 01a « Se connecter » : email + mot de passe → POST /users/signin
export default function LoginScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const canSubmit = email.trim() !== "" && password !== "" && !loading;

  const handleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/users/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();

      if (data.result) {
        // Succès : on enregistre le user et son token (persistés par redux-persist)
        dispatch(login({ token: data.token, ...data.user, onboardingDone: Boolean(data.user.onboardingDone) }));
        setPassword("");
        // Redirection : onboarding si pas encore fait, sinon Accueil.
        // reset() vide l'historique : « retour » ne ramène pas à l'écran de connexion.
        if (data.user.onboardingDone) {
          navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "Home" } }] });
        } else {
          navigation.reset({ index: 0, routes: [{ name: "OnBoarding1" }] });
        }
      } else if (response.status === 403) {
        // Email pas encore validé : on envoie vers l'écran de validation
        navigation.navigate("VerifyEmail", { email: email.trim() });
      } else {
        setError(data.error ?? "Connexion impossible.");
      }
    } catch {
      setError("Impossible de joindre le serveur. Vérifie ta connexion.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen style={{ flexGrow: 1, justifyContent: "center" }}>
      <AppText variant="titleL" style={{ textAlign: "center" }}>Se connecter</AppText>

      <Field
        icon="user"
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />

      <Field
        icon="lock"
        placeholder="Mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => canSubmit && handleLogin()}
        actionIcon="eye"
        onAction={() => setShowPassword(!showPassword)}
      />

      {error !== "" && (
        <AppText variant="small" style={{ color: colors.rose, textAlign: "center" }}>{error}</AppText>
      )}

      <Button label="Se connecter" onPress={handleLogin} loading={loading} disabled={!canSubmit} />
      <Button label="Créer mon compte" variant="verre" onPress={() => navigation.navigate("SignUp")} />
      <Button label="Retour" variant="verre" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
