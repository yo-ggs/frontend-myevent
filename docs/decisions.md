# Décisions techniques

Les choix qui ne sont pas évidents en lisant le code, et pourquoi on les a faits. Ajouter une entrée à chaque nouveau choix important (format : contexte → décision → conséquence).

---

## L'app tourne uniquement dans Expo Go

- **Contexte** : projet de formation, présenté en démo. Faire des builds iOS / Android demande Xcode, Android Studio ou des builds EAS, pour chaque membre de l'équipe.
- **Décision** : l'app est développée, testée et présentée dans **Expo Go**.
- **Conséquence** : on ne peut utiliser que les librairies natives incluses dans Expo Go. Avant d'installer une librairie, vérifier qu'elle marche dans Expo Go.

## Pas de connexion Google

- **Contexte** : la connexion Google était prévue (bouton « Continuer avec Google »).
- **Décision** : abandonnée le 07/12. Connexion par email + mot de passe uniquement.
- **Pourquoi** :
  - `@react-native-google-signin/google-signin`, la librairie recommandée par Expo, contient du code natif : elle ne marche pas dans Expo Go ;
  - `expo-auth-session` s'installe, mais Google refuse les adresses de retour d'Expo Go (`exp://…`), et le service d'Expo qui contournait ce problème (`auth.expo.io`) est abandonné ;
  - `@react-oauth/google` (installée au début) est une librairie pour les sites web, pas pour React Native.
- **Conséquence** : `@react-oauth/google` et `jwt-decode` ont été désinstallées. La carte Trello correspondante est archivée.

## React Navigation 6 plutôt qu'Expo Router

- **Contexte** : Expo propose deux façons de gérer la navigation : **Expo Router** (un fichier = un écran, dans `app/`) et **React Navigation** (navigateurs déclarés dans le code).
- **Décision** : React Navigation 6 (stack + onglets).
- **Conséquence** : les tutos et exemples en ligne qui utilisent `expo-router` (`<Link href>`, dossier `app/`, `_layout.tsx`) ne s'appliquent pas. Chercher les exemples React Navigation **v6** (la v7 a changé certaines API).

## TypeScript

- **Contexte** : le projet a d'abord été créé en JavaScript, puis recréé avec le template TypeScript.
- **Décision** : tout le code est en `.ts` / `.tsx`.
- **Conséquence** : les erreurs de type sont visibles dans VS Code, et `npx tsc --noEmit` vérifie tout le projet avant une PR.

## Redux Toolkit + redux-persist sur AsyncStorage

- **Contexte** : l'utilisateur ne doit pas se reconnecter à chaque ouverture de l'app.
- **Décision** : le store Redux est sauvegardé dans le téléphone avec `redux-persist`, dans `AsyncStorage` (le stockage clé-valeur de React Native, inclus dans Expo Go).
- **Conséquence** : le token et les infos de l'utilisateur survivent au redémarrage. Le `serializableCheck` de Redux Toolkit est désactivé, car redux-persist dispatche des actions qu'il refuserait.

## Pas de secret dans le front

- **Contexte** : tout le code de l'app (et ce qu'il contient) est téléchargé sur le téléphone de l'utilisateur.
- **Décision** : aucune clé secrète dans le front (Cloudinary, MongoDB…). Tout ce qui demande une clé passe par le backend, qui garde son `.env`.
- **Conséquence** : pour envoyer une image, l'app passe par `POST /api/upload` au lieu d'appeler Cloudinary directement.
