# Appeler le backend

La liste complète des routes (body attendu, réponses, erreurs) est dans la doc du backend : **[docs/api.md](https://github.com/yo-ggs/backend-myevent/blob/main/docs/api.md)**. Ce fichier explique seulement comment l'app mobile s'y connecte.

## L'adresse du backend

En local, le backend tourne sur ton ordinateur, port `3000`.

⚠️ **Sur le téléphone, `localhost` désigne le téléphone lui-même**, pas ton ordinateur. Il faut utiliser l'**adresse IP locale** de l'ordinateur, par exemple `http://192.168.1.12:3000`.

Pour trouver ton IP :

- Mac : **Réglages Système → Wi-Fi → Détails**, ou `ipconfig getifaddr en0` dans le terminal
- Windows : `ipconfig` dans le terminal, ligne « Adresse IPv4 »
- Ou plus simple : l'adresse affichée par Expo sous le QR code (`exp://192.168.1.12:8081`), en remplaçant le port par `3000`

Le téléphone et l'ordinateur doivent être sur le **même réseau Wi-Fi**.

### Où mettre cette adresse : le fichier `.env`

Chaque membre de l'équipe a une IP différente, donc l'adresse n'est **jamais écrite en dur** dans le code. Elle se trouve dans un fichier `.env` à la racine du projet, qui n'est pas commité (il est dans le `.gitignore`).

1. Copie le modèle : `cp .env.example .env`
2. Dans `.env`, remplace l'IP par la tienne :

   ```
   EXPO_PUBLIC_BACKEND_URL=http://192.168.1.12:3000
   ```

3. Relance Expo en vidant le cache : `yarn start --clear` (Expo ne lit le `.env` qu'au démarrage)

Dans le code, on lit la variable en haut du fichier :

```js
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
```

> Le préfixe `EXPO_PUBLIC_` est obligatoire : c'est grâce à lui qu'Expo injecte la variable dans l'app. Pas besoin du package `dotenv`, Expo lit le `.env` tout seul.

## Format des réponses

Toutes les réponses du backend contiennent un booléen `result` :

```js
const response = await fetch(`${BACKEND_URL}/users/signin`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const data = await response.json();

if (data.result) {
  // succès : utiliser data.token, data.event…
} else {
  // erreur : afficher data.error à l'utilisateur
}
```

## Routes protégées : le token

À la connexion (`/users/signin`) ou à l'inscription (`/users/signup`), le backend renvoie un `token`. On l'enregistre dans le reducer `user`, et il est conservé grâce à redux-persist.

Pour les routes protégées, on l'envoie dans le header `Authorization` :

```js
fetch(`${BACKEND_URL}/events`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify(event),
});
```

Si le backend répond `401`, le token est absent ou invalide : renvoyer l'utilisateur vers l'écran de connexion.

## Envoyer une image ou une vidéo

En deux temps :

1. Envoyer le fichier à `POST /api/upload` (en `multipart/form-data`). Le backend le met sur Cloudinary et renvoie un objet `media`.
2. Envoyer cet objet `media` dans la requête suivante (avatar, couverture d'event, post…).

```js
const formData = new FormData();
formData.append("file", { uri: photoUri, name: "photo.jpg", type: "image/jpeg" });
formData.append("folder", "avatars");

const response = await fetch(`${BACKEND_URL}/api/upload`, { method: "POST", body: formData });
const data = await response.json(); // { result: true, media: { url, publicId, ... } }
```

> Ne pas mettre de header `Content-Type` à la main pour un `FormData` : `fetch` l'ajoute tout seul avec la bonne valeur.

## Connexion

Uniquement par **email + mot de passe**. Pas de connexion Google (voir [decisions.md](decisions.md)).

### Mot de passe oublié

Le lien « Mot de passe oublié ? » de `LoginScreen` ouvre `screens/auth/ForgotPasswordScreen.tsx`, avec l'email déjà tapé. L'écran appelle `POST /users/forgot-password`, puis affiche toujours « Si un compte existe pour … » : le backend ne dit pas si l'adresse a un compte.

**Le nouveau mot de passe se choisit dans le navigateur, pas dans l'app** : le lien reçu par e-mail (valable 1 h) ouvre un formulaire servi par le backend. Après validation, les sessions ouvertes sont déconnectées et l'utilisateur revient dans l'app pour se connecter. Détails des routes : `docs/api.md` du backend.

## Validation de l'adresse e-mail

Après l'inscription, l'écran `screens/auth/VerifyEmailScreen.tsx` attend que l'utilisateur clique sur le lien reçu par e-mail.

**Le clic se fait dans le navigateur, pas dans l'app** : le backend passe `isVerified` à `true`, mais rien ne prévient l'app. L'écran fait donc du **polling** : toutes les 3 secondes (`POLLING_DELAY_MS`), un `useEffect` appelle `GET /users/me` avec le token, et dès que `user.isVerified` vaut `true`, il arrête le compteur et navigue vers `OnBoarding1`.

```tsx
useEffect(() => {
  const interval = setInterval(async () => {
    const response = await fetch(`${BACKEND_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (data.result && data.user.isVerified) {
      clearInterval(interval);
      navigation.navigate("OnBoarding1");
    }
  }, 3000);

  // Indispensable : arrête le compteur quand on quitte l'écran
  return () => clearInterval(interval);
}, [token]);
```

Le bouton « Renvoyer l'e-mail » appelle `POST /users/resend-email` avec le même token : un nouveau lien est envoyé et l'ancien ne fonctionne plus.

Pour vérifier que le polling tourne, regarde le terminal du backend : une ligne `GET /users/me 200` doit s'afficher toutes les 3 secondes, puis s'arrêter après la validation.

⚠️ Le lien de l'e-mail est construit avec la variable `BACKEND_URL` du **backend**. En local, elle doit contenir l'IP de l'ordinateur (la même que `EXPO_PUBLIC_BACKEND_URL`), sinon le lien ne s'ouvre pas sur le téléphone.
