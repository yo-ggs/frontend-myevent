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

## Partager le lien d'invitation avec le partage du téléphone

- **Contexte** : l'écran « Inviter » (04c) prévoyait des boutons WhatsApp, Messenger et Instagram.
- **Décision** : abandonnés le 09/12. Un seul bouton « Partager le lien d'invitation », qui ouvre la fenêtre de partage d'iOS ou d'Android avec `Share.share()` de React Native.
- **Pourquoi** : chaque application demande sa propre configuration (SDK, clés, schémas d'URL), alors que la fenêtre de partage du téléphone propose déjà toutes les apps installées, ainsi que « Copier ».
- **Conséquence** : aucun paquet à installer pour le partage.

## Lien d'invitation : `expo-linking`, sans site web

- **Contexte** : le lien d'invitation était provisoire (`https://myevent.app/i/<token>`), une adresse qui n'existe pas.
- **Décision** : le lien est créé par `Linking.createURL` d'`expo-linking` et ouvre directement l'app sur l'écran Join. Sans compte, le token est gardé dans Redux (`pendingInviteToken`) jusqu'à la connexion ou la validation de l'e-mail.
- **Pourquoi** : c'est le module officiel d'Expo, il marche dans Expo Go. Le même code donnera `myevent://…` dans une vraie app, sans rien changer. Un lien `https` demanderait un nom de domaine et une page de redirection.
- **Conséquence** : le lien n'ouvre l'app que sur un téléphone qui a Expo Go et le projet lancé (`npx expo start --tunnel` pour un autre réseau). Si une messagerie n'affiche pas les liens `exp://` comme cliquables, on pourra ajouter plus tard une route `https` de redirection sur le backend (`/i/:token`).

## Lien d'invitation en https : page `/join` du backend (14/12)

- **Contexte** : sur Android, les messageries n'affichent pas les liens `exp://` ou `myevent://` comme cliquables. Une coéquipière, qui lance l'app hors d'Expo Go, partageait `myevent://event/<token>` : impossible de cliquer dessus.
- **Décision** : le lien partagé devient `<backend>/join/<token>?app=<lien createURL>`. La page du backend affiche un bouton qui ouvre l'app avec ce lien. Elle n'accepte que `exp://` et `myevent://`, sinon le bouton ouvre `myevent://event/<token>`.
- **Pourquoi** : un lien https est cliquable partout et le backend est déjà en ligne sur Render. Le paramètre `?app` garde Expo Go utilisable pour la démo. Les App Links (Android) et Universal Links (iOS), qui ouvrent l'app sans page intermédiaire, demandent un nom de domaine et un vrai build : trop lourd pour le projet.
- **Conséquence** : l'invité passe par une page web et appuie sur un bouton. Le premier clic peut prendre ~30 s si Render est endormi (offre gratuite). Dans Expo Go, il faut toujours le même Wi-Fi que la personne qui partage, ou `npx expo start --tunnel`.



- **Contexte** : le bouton « Copier » de l'écran « Inviter » doit mettre le lien dans le presse-papiers. Le `Clipboard` intégré à React Native a été retiré.
- **Décision** : `expo-clipboard`, installé avec `npx expo install expo-clipboard`.
- **Pourquoi** : c'est le module officiel d'Expo, il marche dans Expo Go (voir plus haut), sur iOS et Android. `@react-native-clipboard/clipboard` contient du code natif : il ne marche pas dans Expo Go.
- **Conséquence** : après le `git pull` qui l'ajoute, chacun relance `yarn install`. Sinon, l'import échoue et **toute l'app** ne démarre plus (`App.tsx` importe `InviteScreen`), tout comme les tests `App` et `Navigation`.

## Boutons : texte blanc sur le rose et le prune

- **Contexte** : maquette de l'écran « Inviter », 09/12.
- **Décision** : dans [Button.tsx](../components/ui/Button.tsx), le bouton `principal` (rose) a un texte blanc, et le bouton `plein` utilise le dégradé prune (au lieu du noir uni), lui aussi avec un texte blanc. Le jeton `onRose` (texte foncé) reste inchangé, car il sert aussi aux chips actives et aux initiales des avatars roses.
- **Conséquence** : tous les boutons de l'app changent d'apparence (connexion, création d'event, accueil, profil…). Le UI kit Figma doit suivre. `IconButton variant="plein"` garde pour l'instant son fond noir.

## Pas de secret dans le front

- **Contexte** : tout le code de l'app (et ce qu'il contient) est téléchargé sur le téléphone de l'utilisateur.
- **Décision** : aucune clé secrète dans le front (Cloudinary, MongoDB…). Tout ce qui demande une clé passe par le backend, qui garde son `.env`.
- **Conséquence** : pour envoyer une image, l'app passe par `POST /api/upload` au lieu d'appeler Cloudinary directement.

## Logo animé codé avec `Animated`, sans Lottie

- **Contexte** : nouveau logo (cornet + confettis), 11/12. On veut un « pop » suivi d'un flottement partout où le logo apparaît, et une explosion de confettis à certains moments (compte créé, event créé, invitations envoyées, « je participe »).
- **Décision** : les animations sont codées avec `Animated` de React Native et `react-native-svg` (déjà installé). Le logo est découpé en calques (un par morceau). LottieFiles a été écarté.
- **Pourquoi** : aucune dépendance à ajouter, ça marche dans Expo Go, et on peut régler chaque morceau dans le code ([logoShapes.ts](../components/ui/logoShapes.ts)). Avec Lottie, il aurait fallu animer le logo dans un autre outil et ajouter `lottie-react-native`.
- **Conséquence** : pour changer le logo, on met à jour les tracés et les réglages dans `logoShapes.ts`, et on refait les icônes PNG de `assets/`. Le splash natif (avant le démarrage du JS) reste une image fixe : l'animation commence dans `App.tsx`.

## Yarn uniquement (pas npm)

- **Contexte** : `yarn.lock` était ignoré par Git (chacun avait le sien) et `package-lock.json` n'était plus mis à jour depuis l'écran d'inscription (il ne contenait ni `expo-clipboard` ni la carte). Il n'y avait donc aucune liste de versions commune : chacun pouvait installer des versions différentes.
- **Décision** : l'équipe utilise **seulement yarn** (version 1, installée avec `npm install -g yarn`). `yarn.lock` est maintenant commité (c'est la liste de versions commune) ; `package-lock.json` est supprimé et listé dans `.gitignore`.
- **Commandes** :

| À faire                                                                                                                                                   | À ne plus faire                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `yarn install`                                                                                                                                            | `npm install`                        |
| `npx expo install <paquet>` (choisit la version compatible avec Expo, et utilise yarn grâce à `yarn.lock`) ; `yarn add -D <paquet>` pour un outil de test | `npm install <paquet>`               |
| `yarn remove <paquet>`                                                                                                                                    | `npm uninstall <paquet>`             |
| `npx expo start`, `yarn jest` (une fois) ou `yarn test` (mode surveillance, ne s'arrête pas)                                                              | `npm start`, `npm test`, `npm run …` |

- **Conséquence** :
  - `npx` reste autorisé pour lancer un outil sans l'installer (`npx expo start`, `npx prettier@3 …`) : il ne touche pas aux paquets du projet ;
  - après un `git pull` qui change `package.json`, relancer `yarn install` ;
  - si un `package-lock.json` réapparaît (quelqu'un a lancé `npm install`), le supprimer : il est ignoré par Git, mais il ne doit pas servir.
