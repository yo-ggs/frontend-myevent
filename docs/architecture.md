# Architecture

## Organisation des dossiers

```
frontend-myevent/
├── index.js            Point d'entrée : enregistre App auprès d'Expo (ne pas modifier)
├── App.tsx             Racine de l'app : store Redux, persistance, navigation
├── app.json            Configuration Expo (nom, icônes, orientation…)
├── screens/            Un fichier par écran, nommé `<Nom>Screen.tsx`, rangé par thème (auth/, event/, explore/…)
├── components/         Composants réutilisés par plusieurs écrans (ex. UserRow, TabBar)
│   └── ui/             UI kit Figma : boutons, champs, cartes, avatars… (voir plus bas)
├── styles/             Jetons du UI kit (theme.ts : couleurs, rayons, typo) et polices
├── types/              Types partagés, dont navigation.ts (écrans et paramètres)
├── reducers/           Un fichier par slice Redux (voir plus bas)
├── test/               Tests Jest + Testing Library
├── assets/             Icônes et images de l'app
└── docs/               Cette documentation
```

## UI kit (`components/ui`)

Les composants reprennent le UI kit Figma. On les importe depuis `components/ui` :

```tsx
import { Button, Glass, SearchBar } from '../../components/ui';
```

Avant de créer un style à la main dans un écran, vérifier si le composant existe déjà ici. Les couleurs viennent toujours de `styles/theme.ts`, jamais en dur.

### Boutons : `Button`

| Variante | Fond | Texte | Exemple |
|---|---|---|---|
| `principal` (par défaut) | Rose | Blanc | « Envoyer les invitations », « Copier », « Invité » |
| `plein` | Dégradé prune | Blanc | « + Ajouter » |
| `verre` | Verre dégradé | Foncé | « Terminé » |
| `verreRose` | Verre dégradé | Rose | « Retirer », « Ajouté » |

Tailles : `M` (50 px, par défaut) ou `S` (36 px, en pilule). Une icône s'ajoute avec `icon="send"` (noms dans [Icon.tsx](../components/ui/Icon.tsx)).

> Dans les tests, le nom d'un bouton avec icône contient aussi le caractère de l'icône : le chercher avec une regex, ex. `getByRole('button', { name: /Retirer/ })`.

### Mot de passe : `PasswordField`

Un `Field` avec un œil à droite pour afficher ou masquer la saisie. Chaque champ gère son propre œil : l'écran n'a pas d'état à ajouter. **Tous les champs de mot de passe de l'app l'utilisent** (connexion, inscription, modales du Profil) : ne pas remettre un `Field` avec `secureTextEntry`.

```tsx
<PasswordField placeholder="Mot de passe" value={password} onChangeText={setPassword} />
```

- Il accepte les mêmes props que `Field` (`onDark`, `containerStyle`, `returnKeyType`…), sauf `secureTextEntry`, `actionIcon` et `onAction`, qu'il gère lui-même.
- `autoCapitalize="none"` et `autoCorrect={false}` sont mis par défaut.
- L'icône passe de `eye` à `eyeOff` (œil barré) quand le mot de passe est visible. Dans les tests, l'œil se trouve avec `getByRole('button', { name: 'Afficher le mot de passe' })`, puis `'Masquer le mot de passe'`.

### Barre de recherche : `SearchBar`

Une loupe, un champ et un séparateur en bas, sans fond propre : elle se pose en haut d'une carte `Glass`, au-dessus de la liste des résultats.

```tsx
<Glass>
  <SearchBar placeholder="Chercher un nom…" value={query} onChangeText={setQuery} />
  <ScrollView style={{ maxHeight: USER_ROW_HEIGHT * 5 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
    {results.map((user, i) => (
      <UserRow key={user._id} firstname={user.firstname} lastname={user.lastname} avatarUrl={user.avatar?.url} index={i}>
        {/* bouton */}
      </UserRow>
    ))}
  </ScrollView>
</Glass>
```

### Logo animé : `LogoMark` et `Logo`

Le logo est un cornet rose et 7 confettis, posés sur le carré prune. Les formes et les réglages de l'animation sont dans [logoShapes.ts](../components/ui/logoShapes.ts). La source est le fichier Figma `design/logo-myevent-confetti-nuit 3.svg`, rangé dans le dossier `myevent`, hors du dépôt.

```tsx
<LogoMark size={88} />                                     // pop + flottement (par défaut)
<LogoMark size={96} onEnd={() => setIntroDone(true)} />   // onEnd : fin du pop
<LogoMark size={48} animation="none" />                    // logo fixe
<Logo size={28} />                                         // symbole + « myEvent »
```

| Prop | Valeurs | Rôle |
|---|---|---|
| `size` | nombre (36 par défaut) | Taille en px. Les formes sont dessinées dans un carré de 48 : on multiplie par `size / 48`. |
| `square` | `true` (défaut) / `false` | Carré prune derrière le cornet. L'explosion n'en a pas. |
| `animation` | `'popFloat'` (défaut), `'explosion'`, `'none'` | Voir ci-dessous. |
| `onEnd` | fonction | `popFloat` : appelée à la fin du pop (le flottement continue). `explosion` : appelée à la fin. |

- **Pop + flottement** : le cornet grossit en tournant un peu (0,5 s). Les confettis sortent ensuite du cornet un par un, avec un petit rebond (de 0,45 à 1,2 s). Puis chacun flotte en boucle, à son propre rythme pour qu'ils ne bougent pas ensemble.
- **Explosion** : 8 billes jaillissent du cornet puis retombent en disparaissant. Ensuite, les confettis se posent, sans flottement. `onEnd` est appelé environ 2 s après le début.
- **Comment c'est fait** : chaque morceau est un calque à part (`Animated.View` en `position: absolute`, avec son propre `<Svg>`). Son `transformOrigin` est placé sur le centre du morceau, pour qu'il grossisse et tourne sur lui-même. On utilise `Animated` de React Native et `react-native-svg`, **sans aucune librairie en plus**, et toutes les animations tournent avec `useNativeDriver: true`.
- Les animations démarrent au montage du composant et s'arrêtent quand il disparaît (`stop()` dans le `return` du `useEffect`).

Où il apparaît :

| Écran | Taille |
|---|---|
| Ouverture de l'app ([App.tsx](../App.tsx)) | 96 |
| Connexion, inscription, validation de l'e-mail | 88 |
| Onboarding (en-tête, `<Logo size={28} />`) | 39 |
| Accueil (en-tête) | 34 |

**Ouverture de l'app** : `App.tsx` affiche le logo tant que les polices ne sont pas chargées **ou** que le pop n'est pas fini (`introDone`). Le pop n'est donc jamais coupé, même si les polices chargent vite.

### Texte qui défile : `MarqueeText`

Un texte sur **une seule ligne**, affiché en entier. S'il tient dans la largeur, il reste fixe et centré. S'il est trop long, il défile en boucle : pause de 0,8 s sur le début, il glisse jusqu'à la fin (50 px/s), pause de 0,8 s, puis il revient.

```tsx
<MarqueeText variant='titleXL' style={[neon, { paddingTop: 14 }]}>
  {event.title}
</MarqueeText>
```

- Utilisé pour le titre de la page d'un event ([EventPage](../components/event/EventPage.tsx)). Ailleurs, les titres d'events gardent `formatTitle` (2 lignes de 16 caractères).
- `align` : `'center'` (par défaut) ou `'left'`, la position du texte quand il tient dans la largeur.
- Dans un en-tête : `<Header title="Coorganisateur" marquee />` remplace le titre coupé par « … » par un `MarqueeText` (aligné à gauche, ou centré avec `center`). Utilisé sur l'écran Coorganisateur.
- Il prend toute la largeur libre (`flex: 1`) : à poser dans une ligne, entre d'autres éléments.
- **Comment c'est fait** : la largeur disponible vient de `onLayout`, celle du texte d'un `ScrollView` horizontal non défilable (`onContentSizeChange`), où le texte garde sa largeur réelle sans retour à la ligne. Animation `Animated` avec `useNativeDriver: true`, arrêtée quand le composant disparaît.
- **Tests** ([test/MarqueeText.test.tsx](../test/MarqueeText.test.tsx)) : les largeurs sont simulées avec `fireEvent(…, 'layout')` et `fireEvent(…, 'contentSizeChange')`. Avec le pilote natif, la position du texte ne change pas dans les tests : on vérifie les étapes demandées à `Animated` (`delay`, `timing`, `loop`).

### Explosion de confettis : `Explosion`

Une fenêtre (`Modal`) par-dessus toute l'app, qui joue `<LogoMark animation="explosion" square={false} size={160} />`. Elle appelle `onFinish` à la fin, environ 2 s plus tard.

```tsx
const [celebrate, setCelebrate] = useState(false);
// … après la réponse du backend : setCelebrate(true)
<Explosion visible={celebrate} onFinish={() => setCelebrate(false)} />
```

| Moment | Écran | Fond | Après |
|---|---|---|---|
| Compte créé | [SignUpScreen](../screens/auth/SignUpScreen.tsx) | Plein écran prune (`withBackground`) | Navigation vers `VerifyEmail` |
| Event créé | [CreateEventScreen](../screens/event/CreateEventScreen.tsx) | Plein écran prune (`withBackground`) | Navigation vers `MyEvent` (`fromCreation: true`) |
| Invitations envoyées (au moins 1 nouvelle) | [InviteScreen](../screens/event/InviteScreen.tsx) | Aucun : le logo apparaît sur l'écran | Retour sur `MyEvent` (page de modif) |
| « Je participe » | [EventPage](../components/event/EventPage.tsx) (écran 5a) | Aucun | On reste sur l'écran |
| Invitation acceptée | [NotificationsScreen](../screens/NotificationsScreen.tsx) | Aucun | On reste sur l'écran |

- **Transition** (compte, event) : on garde le résultat du backend dans un état (`newEmail`, `createdId`), qui sert aussi à rendre l'explosion visible (`visible={!!createdId}`). La navigation se fait dans `onFinish`, et l'état est remis à vide. Sinon, l'explosion resterait par-dessus l'écran suivant, car l'écran d'avant reste monté dans la pile.
- **Accueil** : un appui sur le petit logo ne passe pas par `Explosion`. Le `LogoMark` lui-même rejoue `animation="explosion"` sur place (une `key` qui change à chaque appui le fait repartir de zéro). Pas de `Modal` : le reste de la page reste utilisable. Après l'explosion, les confettis restent posés, sans flottement.
- L'explosion part **après** la réponse du backend, jamais avant : on ne fête pas une erreur. Elle ne part pas quand on passe à « Je ne participe pas », ni quand toutes les personnes étaient déjà invitées.
- Les billes de l'explosion sont roses, violettes et pêche, **jamais blanches** : sans fond, elles seraient invisibles sur les écrans clairs.

> **Tests** : [jest.setup.js](../jest.setup.js) remplace `Explosion` par un faux (`jest.fn`). Ce faux appelle `onFinish` dès qu'il est visible et n'affiche rien, pour que la suite du parcours continue. Pour vérifier qu'elle a été affichée, chaque fichier de test a un petit outil `explosionShown(withBackground)` qui lit `(Explosion as jest.Mock).mock.calls`. Le vrai logo animé est testé dans [test/Logo.test.tsx](../test/Logo.test.tsx), avec de fausses horloges (`jest.useFakeTimers`).

### Bulles d'aide de la première utilisation : `CoachMarks` (dans `components/`)

La première fois qu'on ouvre un écran, le fond s'assombrit, l'élément expliqué reste éclairé et une bulle dit quoi faire (« 1 / 3 », **Passer**, **Précédent** (absent sur la 1re bulle), **Suivant**, puis **C'est compris**). Chaque écran n'est expliqué qu'**une fois** : son nom est ajouté à `app.tipsSeen` (Redux, sauvegardé par redux-persist, gardé à la déconnexion comme l'onboarding).

```tsx
import CoachMarks, { CoachStep, CoachTarget } from '../components/CoachMarks';

const tips: CoachStep[] = [
  { target: 'home.create', title: 'Crée ton premier event', text: 'Appuie ici…' },
  { title: 'Sans target', text: 'Bulle au milieu de l’écran.' },
];

<CoachTarget id='home.create'>
  <Button label='Créer nouvel event' … />
</CoachTarget>
…
<CoachMarks screen='home' steps={tips} ready={!loading} />   // à la fin de l'écran
```

- `CoachTarget` entoure l'élément d'une `View` (avec `style` si la mise en page en a besoin, ex. une ligne). Les onglets de la barre du bas sont déjà entourés : `tab.Home`, `tab.Notifications`…
- Une étape dont l'élément n'est pas affiché est **sautée** (ex. « Je participe » pour l'organisateur). Un élément hors de l'écran (il faudrait défiler) : la bulle s'affiche au milieu.
- `ready` : les bulles attendent que l'écran ait chargé, puis 0,6 s (fin de l'animation d'arrivée).
- Écrans concernés : `home`, `explore`, `createEvent`, `event.guest`, `event.manager`, `myEvent`, `invite`, `chat`, `notifications`.
- **Revoir les bulles** : bouton « Revoir les explications » du Profil (`resetTips`).

> **Tests** : [jest.setup.js](../jest.setup.js) remplace `CoachMarks` par un faux qui n'affiche rien (sinon les bulles recouvrent les écrans testés). Le vrai composant est testé dans [test/CoachMarks.test.tsx](../test/CoachMarks.test.tsx), avec `jest.requireActual`.

### Icônes de l'app

Les icônes iOS et Android (`assets/icon.png`, `android-icon-*.png`), `splash-icon.png` et `favicon.png` sont générées à partir du même SVG. Le fond de l'icône adaptative Android est prune (`#2A1338`, dans [app.json](../app.json)). Pour les refaire après un changement de logo : exporter chaque fichier depuis Figma, aux mêmes tailles et avec le même nom.

### Ligne de personne : `UserRow` (dans `components/`)

Avatar + « Prénom Nom » + une action à droite (passée en `children`).

- On lui passe `firstname` et `lastname` tels qu'ils sont en base : c'est `UserRow` qui les affiche, **toujours dans l'ordre prénom puis nom**.
- La photo s'affiche si `avatarUrl` existe, sinon les initiales, sur un fond qui alterne rose, prune et verre selon `index`.
- `USER_ROW_HEIGHT` (56 px) est exporté pour limiter la hauteur d'une liste à un nombre de lignes. Sur l'écran « Inviter », la recherche affiche 10 résultats au maximum, dont 5 visibles : les autres en faisant défiler.

> Une liste qui défile dans un écran qui défile déjà : utiliser un `ScrollView` avec `nestedScrollEnabled` (sinon elle ne défile pas sur Android), pas une `FlatList` (React Native affiche l'avertissement « VirtualizedLists should never be nested inside plain ScrollViews »).

## Navigation

On utilise **React Navigation 6** : `@react-navigation/native`, `native-stack` et `bottom-tabs`.

Organisation prévue (carte Trello « Mise en place technique ») :

```
NavigationContainer
└── Stack
    ├── Écrans de connexion   Connexion, Création de compte, Validation e-mail, Onboarding
    └── TabNavigator          (une fois connecté)
        ├── Explorer
        ├── Accueil
        ├── Créer           ouvre le formulaire CreateEvent (dans le Stack)
        ├── Notifications
        └── Profil
```

Les écrans de détail (détail d'un event, messagerie…) s'ajoutent dans le Stack, au-dessus des onglets : la barre d'onglets n'y est donc pas visible.

### Créer un event : formulaire par-dessus les onglets

L'onglet « Créer » n'affiche rien lui-même : son `tabPress` (dans [App.tsx](../App.tsx)) ouvre l'écran `CreateEvent` du Stack, [CreateEventScreen](../screens/event/CreateEventScreen.tsx). Le bouton « Créer nouvel event » de l'accueil ouvre le même écran. La barre d'onglets y est redessinée par `StaticTabBar focused='Create'`.

- **Le formulaire repart vide à chaque ouverture**, puisque l'écran est recréé.
- **Quitter un formulaire commencé demande confirmation.** Un formulaire est commencé dès qu'un champ ou la photo diffère du formulaire vide. L'écouteur `beforeRemove` affiche alors « Quitter la création ? » (Continuer / Quitter), que l'on quitte par la flèche retour, le bouton retour Android ou un autre onglet de la barre.
- **Le balayage iPhone est coupé** (`gestureEnabled: false`) tant que le formulaire est commencé, car React Navigation 6 ne peut pas afficher la fenêtre pendant ce geste natif.
- **Après la création**, le formulaire est vidé avant d'ouvrir `MyEvent` : aucune fenêtre ne s'affiche.

### Organisateur IA (bouton « IA »)

Le bouton rose **IA** en haut à droite du formulaire (une vague y passe en boucle) ouvre le panneau « Organisateur IA » [EventAssistantPanel](../components/event/EventAssistantPanel.tsx), posé sous le formulaire, au-dessus de la barre d'onglets. On parle, et **les champs se remplissent**.

La bordure du panneau tourne en boucle ([RotatingBorder](../components/ui/RotatingBorder.tsx)) : un grand carré en dégradé (rose, rose clair, prune), de la taille de la diagonale du panneau (mesurée avec `onLayout`), tourne derrière le contenu en 3 s. Le contenu le cache, sauf sur une bande de 2 px tout autour. Le cadre a `overflow: 'hidden'` pour couper le carré.

1. **Écoute** (`expo-audio`) : le panneau affiche « Décris-nous ton event ! », joue un ding ([assets/sounds/mic-on.wav](../assets/sounds/mic-on.wav)) puis ouvre le micro. Le bouton micro ([MicButton](../components/event/MicButton.tsx)) montre d'un coup d'œil si l'app écoute : ouvert, un micro rose qui rebondit, entouré de deux halos roses qui grandissent et s'effacent en vague (`Animated`, en boucle) ; éteint, un micro barré, prune.
2. **Fin de la phrase** : l'enregistreur mesure le volume (`isMeteringEnabled`, `useAudioRecorderState`). Les réglages sont en haut du fichier :
   - après avoir parlé (au-dessus de -33 dB), 1,1 s de silence envoie l'enregistrement ;
   - rien dit pendant 8 s arrête sans rien envoyer ;
   - au bout de 30 s, l'enregistrement part dans tous les cas.

   Le bouton micro permet aussi d'envoyer tout de suite.
3. **Un seul envoi** : `POST /ai/event-assistant` en multipart reçoit l'enregistrement (`audio`), **la conversation d'avant** (`messages`, gardée dans un `ref` et jamais affichée) et **le formulaire actuel** (`form`, mêmes noms de champs que `POST /events`). Le backend transcrit l'audio, puis l'IA répond `{ heard, reply, draft, missing }` (`heard` : le texte entendu). Pendant l'attente, le panneau devient rose et une vague y passe. Une réponse prend environ 2,5 à 4 s.
4. **Rien entendu** (`heard` vide) : le panneau affiche « Je n'ai rien entendu » et le formulaire ne change pas.
5. **Remplissage** : `draft` est le brouillon complet, vérifié par le serveur MCP (outil `update_draft`). `applyDraft` le copie dans les champs :
   - `date` donne le jour et l'heure ;
   - un type hors liste (« Baptême ») va dans la chip « Personnaliser » ;
   - `address` est une adresse trouvée par le backend sans doute possible (une ville seule comme « Lyon », ou « 10 rue de la Paix Paris ») : elle est choisie directement, et l'event sera sur la carte ;
   - `place` est ce que l'utilisateur a dit quand ce n'est pas sûr (« Le Perchoir Paris », « Chez moi ») : voir l'étape 7.

   Les champs qui changent reçoivent une bordure rose et une vague ([AiHighlight](../components/ui/AiHighlight.tsx), [Wave](../components/ui/Wave.tsx)). La bordure disparaît dès qu'on modifie le champ à la main.
6. **Voix** (`expo-speech`, `fr-FR`) : `reply` (la question sur ce qui manque) est lue, puis le micro **se relance tout seul** tant que l'IA pose une question (réponse terminée par « ? ») ou qu'il manque un champ (`missing`). Quand c'est fini (« C'est prêt ! … »), un carillon joue ([assets/sounds/done.wav](../assets/sounds/done.wav)) et le micro ne se relance plus. Le bouton haut-parleur coupe la voix ; la voix s'arrête aussi quand on parle ou qu'on ferme le panneau.
7. **Lieu à choisir** : quand le brouillon contient un nouveau `place` (3 lettres au moins), `applyDraft` ne le garde pas comme lieu libre. Il ouvre la liste d'adresses du champ, comme quand on tape à la main : « Utiliser « … » » en haut, puis toutes les adresses trouvées. `applyDraft` renvoie alors `true` :
   - l'IA dit seulement « Choisis ton adresse dans la liste ? » ;
   - le micro ne se relance pas, et le panneau affiche « Touche ton choix dans la liste, ou appuie sur le micro. » ;
   - le choix (`placeChoice`, donné au panneau par le formulaire) part à l'IA **en texte** (`POST /ai/event-assistant` en JSON) : « J'ai choisi l'adresse … » ou « Je garde « … » comme lieu ». L'IA continue avec ce qui manque, ou « C'est prêt ! ».

   Un lieu pas encore choisi n'est pas envoyé dans `form` : pour l'IA, un lieu présent dans le formulaire est un lieu choisi. Un appui sur le micro répond à la voix à la place de la liste.
8. **Photo de couverture dessinée par l'IA** : quand tout est rempli et qu'il n'y a pas de photo (`form.hasPhoto` vaut `false`), l'IA demande « Tu veux que je génère une photo de couverture ? Décris-moi l'image. ». Si l'utilisateur décrit une image, la réponse contient `cover` (la description) et le panneau :
   - dit « Je dessine ta photo… » ; le panneau devient rose avec la vague, et la couverture du formulaire affiche « L'IA dessine ta photo… » avec une vague (`onDrawing`) ;
   - appelle `POST /ai/cover-image` (`{ description, title, type }`, environ 10 s), et écrit l'image reçue (base64) dans un fichier du cache (`new File(Paths.cache, …)`, `expo-file-system`) ;
   - donne ce fichier au formulaire (`onCover`) : il devient la photo, entourée de rose comme un champ rempli par l'IA, et part avec `POST /events` comme une photo de la galerie ;
   - si plus rien ne manque, dit « Voilà ta photo ! C'est prêt, appuie sur Créer un événement pour envoyer tes invitations. » avec le carillon, et n'écoute plus ;
   - sinon, dit « Voilà ta photo ! Tu en veux une autre ? » et réécoute. Dans la conversation renvoyée au backend, cette phrase remplace « Je dessine ta photo… ».

   Choisir une photo à la main enlève la bordure rose. En cas de panne, le message du backend s'affiche et l'IA demande « Tu veux que je réessaie ? ».

Les consignes de l'IA (pas de reformulation, titre inventé s'il manque, une courte question sur ce qui manque) sont dans `modules/eventAssistant.js` du backend.

**L'IA ne crée jamais l'event** : on choisit la photo de couverture soi-même, puis on appuie sur « Créer un événement ». En cas d'erreur, le panneau affiche le message du backend, qui dit d'où vient la panne (OpenRouter, serveur MCP… voir `reason` dans la doc de l'API du backend), ou « Backend injoignable » si la requête n'arrive pas au backend.

Les deux sons ont été générés par un petit script (notes de clochette), sans droits d'auteur. Dans les tests, `expo-audio` et `expo-speech` sont remplacés par des faux dans [jest.setup.js](../jest.setup.js) : `mockRecorderState({ metering, durationMillis })` simule le volume du micro.

Les écrans et leurs paramètres sont déclarés dans [types/navigation.ts](../types/navigation.ts). Cas particulier : `Invite` reçoit `title`, `visibility` et `inviteToken` en paramètres, passés par MyEventScreen qui a déjà chargé l'event. Chaque event a un `inviteToken`, généré à sa création.

### Lien d'invitation (écran `Join`)

Le lien partagé depuis « Inviter » est un lien **https** vers le backend : `<EXPO_PUBLIC_BACKEND_URL>/join/<token>?app=<lien vers l'app>`. Les messageries (WhatsApp, SMS sur Android…) ne rendent cliquables que les liens `http(s)://` : un lien `exp://` ou `myevent://` y reste du simple texte.

- Le lien vers l'app est créé par `Linking.createURL('event/' + inviteToken)` (`expo-linking`). Dans Expo Go, il ressemble à `exp://<adresse d'Expo>/--/event/<token>`. Dans une app installée, c'est `myevent://event/<token>` (le `scheme` de `app.json`).
- La page `GET /join/:token` du backend (voir `docs/api.md` du backend) affiche un bouton « Ouvrir dans myEvent » qui ouvre ce lien. Sans `?app` valide, le bouton ouvre `myevent://event/<token>`.

Dans [App.tsx](../App.tsx), l'option `linking` du `NavigationContainer` relie `event/:inviteToken` à l'écran [JoinScreen](../screens/event/JoinScreen.tsx). `initialRouteName` laisse l'écran de départ habituel (Accueil, Explore ou Onboarding) sous Join : le retour arrière ne tombe pas sur un écran vide.

| Situation | Ce que fait Join |
|---|---|
| Connecté | Appelle `POST /events/join/:inviteToken` (l'utilisateur devient invité), puis remplace Join par `EventDetail`. Il choisit ensuite s'il participe. |
| Pas connecté | Garde le token dans Redux (`app.pendingInviteToken`, sauvegardé par redux-persist) et ouvre Login. Après la connexion (LoginScreen) ou la validation de l'e-mail (VerifyEmailScreen), l'app ouvre Join par-dessus l'Accueil, qui termine l'invitation et efface le token. |
| Lien invalide, event terminé, serveur injoignable | Affiche le message d'erreur et un bouton « Retour à l'accueil ». |

Pour tester le lien sur un autre téléphone, lancer Expo avec `npx expo start --tunnel` : le lien contient alors une adresse joignable depuis Internet.

### Carte Explorer

Le bouton « Liste / Carte » d'[ExploreScreen](../screens/explore/ExploreScreen.tsx) bascule entre les deux vues **dans le même écran** : la carte est le composant [ExploreMap](../components/explore/ExploreMap.tsx), qui reçoit les critères de la liste (`query`, `type`, `city`, `date`). Dans l'onglet Explorer, la **barre d'onglets reste visible** sous la carte (`withTabBar` : la fiche se pose au-dessus). Le chevron « < » revient à la liste, avec les mêmes filtres. Quitter l'onglet remet la vue Liste. La liste et la carte font la **même recherche** `GET /events/explore` : les paramètres sont construits par `exploreParams` ([utils/explore.ts](../utils/explore.ts)). Le backend renvoie les events publics et les events privés où l'utilisateur est invité, organisateur ou coorganisateur.

- **Centre de la carte et distances** : la ville choisie ; sans ville (même avec un type ou une date), la position de l'utilisateur (permission demandée à l'ouverture) ; position refusée et pas de ville : toute la France, sans distances.
- **Marqueurs** : seuls les events avec une adresse géolocalisée (`location.coordinates`, `[longitude, latitude]`) en ont un. Les events en ligne ou avec un lieu libre (« Chez moi ») n'apparaissent pas sur la carte. Le marqueur est une goutte (carré à 3 coins arrondis tourné de 45°, pointe sur l'adresse) rose avec un bord blanc et l'icône de l'app (le cotillon : `assets/images/marker-icon.png`, copie de `assets/icon.png` réduite en 96 × 96 px avec `sips -z 96 96 assets/icon.png --out assets/images/marker-icon.png`, à refaire si l'icône change), prune quand il est sélectionné. Sur Android, une image n'apparaît dans un marqueur figé que si elle est chargée : le marqueur garde `tracksViewChanges` jusqu'au `onLoad` de l'image, puis il est figé. La position de l'utilisateur (marqueur `my-position`, pas le point bleu du système) est une pilule rose « ➤ Moi » (icône `myLocation`) au-dessus d'un petit point rose ancré sur la position exacte.
- **Appui sur un marqueur** : fiche en bas avec la date, le titre, « moment · distance · participants » et le bouton « Voir » (page de l'event). Un appui ailleurs sur la carte la ferme. Le moment vient de `momentOfDay` ([utils/eventFormat.ts](../utils/eventFormat.ts)) : Matinée de 5 h à 11 h 59, Journée de 12 h à 17 h 59, Soirée de 18 h à 4 h 59.
- **Barre du haut** : retour à la liste (les filtres y sont gardés) et le résumé des critères (« Lyon · Concert · 19/12/2026 »), ou « Lieux · Type · Date » sans critère.
- **Filtre Ville** ([CityPicker](../components/explore/CityPicker.tsx)) : fenêtre qui remonte au-dessus du clavier (`KeyboardAvoidingView`), champ fixe en haut (sélectionné à l'ouverture, bouton ⓧ pour effacer), villes en lignes « Lyon » + « 69001 · Rhône » (champs `departement` et `codesPostaux` de geo.api.gouv.fr, dans `searchExploreCities`), ✓ sur la ville choisie, « Toutes les villes » en haut. Recherche dès 2 lettres ; messages « Tape au moins 2 lettres », « Recherche… », « Aucune ville trouvée », « Recherche de villes indisponible ». `keyboardShouldPersistTaps="handled"` : un seul appui choisit la ville, clavier ouvert. Testé dans [test/CityPicker.test.tsx](../test/CityPicker.test.tsx).
- **Tests** ([test/ExploreMap.test.tsx](../test/ExploreMap.test.tsx), bascule Liste ↔ Carte dans [test/ExploreScreen.test.tsx](../test/ExploreScreen.test.tsx)) : `react-native-maps` est remplacé par des `<View>` (jest.setup.js), un marqueur se touche avec `fireEvent.press` sur son `testID` (`marker-<id>`). `expo-location` est remplacé par un faux dans le fichier de test.

### Onglet Profil

[ProfileScreen](../screens/ProfileScreen.tsx) affiche deux types de données :

- **nom, email, avatar** : lus dans Redux (`user.value.profile`), déjà remplis à la connexion. Les modales de modification (carte Trello « gérer mon compte ») doivent donc mettre Redux à jour après chaque changement, sinon l'écran affiche l'ancienne valeur.
- **compteurs « events créés » / « participations »** : chargés avec `GET /users/me`, qui renvoie `stats: { created, participations }`. Tant que le back ne répond pas, ils restent à `00`.
- **adresse email** : ce même appel renvoie l'adresse actuelle, qui remplace celle de Redux (`updateProfile`), et `pendingEmail` si un changement est en cours.

`GET /users/me` est rappelé dans deux cas (fonction `loadMe`) :

- **à chaque arrivée sur l'onglet**, avec `useFocusEffect` : un onglet reste chargé quand on en change, un simple `useEffect` ne se relancerait pas ;
- **au retour dans l'app**, avec `AppState` (statut `active`) : après avoir cliqué sur le lien dans sa boîte mail, l'utilisateur revient sur l'onglet Profil qu'il n'a jamais quitté, donc `useFocusEffect` ne se relance pas.

La nouvelle adresse s'affiche ainsi dès le retour dans l'app. Dans les tests, `useFocusEffect` est remplacé par un `useEffect` (même principe que `MyEventScreen.test.tsx`). Pour simuler le retour dans l'app, les tests remplacent `AppState.addEventListener` avec `jest.mocked(...).mockImplementationOnce(...)`, et non `jest.spyOn(...)` + `mockRestore()` : c'est déjà un faux fourni par React Native, et `mockRestore()` lui ferait renvoyer `undefined` dans tous les tests suivants (`subscription.remove` plante).

Les boutons de l'écran :

| Bouton | Ce qu'il fait |
|---|---|
| Modifier | Ouvre une [EditModal](../components/event/EditModal.tsx) (bouton « Confirmer » grâce à la prop `saveLabel`) pré-remplie avec le prénom et le nom. « Changer la photo » ouvre la galerie : la photo choisie s'affiche en aperçu dans l'avatar, mais n'est envoyée qu'au clic sur Confirmer (Annuler n'envoie rien, et la sélection est oubliée à la réouverture). Confirmer appelle `PUT /users/me`, puis, si une photo a été choisie, `PUT /users/me/avatar` en formulaire (champ `photo`, avec le `fetch` d'`expo/fetch` comme pour la couverture d'un event). Chaque réponse passe dans `updateProfile`. En cas d'erreur, le message du back s'affiche dans la modale, qui reste ouverte. |
| Modifier mon adresse email | Ouvre une EditModal avec la nouvelle adresse (clavier email, sans majuscule automatique) et le mot de passe. Confirmer appelle `PUT /users/me/email`, ferme la modale et affiche l'alerte « Vérifie ta boîte mail ». **L'adresse ne change pas tout de suite** : le back l'a mise en attente et a envoyé un lien à la nouvelle adresse. Tant que la demande est en cours (`pendingEmail` renvoyé par `GET /users/me`, ou par la réponse du PUT), la modale rappelle en haut « Un lien a été envoyé à … Ton adresse actuelle reste active jusqu'à la validation. » On peut quand même faire une nouvelle demande, qui remplace l'ancienne. Une erreur (mot de passe faux, adresse déjà prise) s'affiche dans la modale. |
| Modifier mon mot de passe | Ouvre une EditModal avec 3 champs masqués (`secureTextEntry`), vides à chaque ouverture : mot de passe actuel, nouveau, confirmation. La confirmation est vérifiée dans l'app seulement (elle n'est pas envoyée au back). Confirmer appelle `PUT /users/me/password` avec `currentPassword` et `newPassword`, ferme la modale et affiche une alerte « Mot de passe modifié ». Un mauvais mot de passe actuel (403) affiche le message du back dans la modale. Rien à mettre à jour dans Redux : le token ne change pas. |
| Supprimer mon compte | Ouvre une EditModal (bouton « Supprimer ») avec un avertissement : l'action est définitive, et les events que l'on organise sont supprimés pour tous leurs invités. Un seul champ, le mot de passe (vide à chaque ouverture). Supprimer appelle `DELETE /users/me` avec `{ password }`, puis `logout()`, retour à Explorer et alerte « Compte supprimé ». Pas d'appel à `/users/signout` : le compte et son token n'existent plus. Un mauvais mot de passe (403) affiche le message du back dans la modale, et on reste connecté. `setSaving(false)` est appelé avant `logout()`, car l'écran disparaît ensuite. |
| Se déconnecter | Appelle `POST /users/signout` (le back remplace le token, l'ancien ne marche plus), puis `logout()` et retour à Explorer. Si le back ne répond pas, l'appareil est déconnecté quand même. Une alerte native (`Alert.alert`) demande d'abord confirmation : « Annuler » ferme l'alerte sans rien faire, « Se déconnecter » (en rouge sur iOS, `style: 'destructive'`) lance la déconnexion. Dans les tests, on espionne `Alert.alert` et on appelle l'`onPress` du bouton voulu. |

L'action `updateProfile` de `reducers/user.ts` fusionne les champs reçus dans `profile` sans toucher aux autres : elle sert après chaque modification (nom, photo, email).

## Store Redux

Le store est créé dans [App.tsx](../App.tsx) avec Redux Toolkit, puis sauvegardé dans le téléphone avec **redux-persist** (stockage `AsyncStorage`). L'utilisateur reste donc connecté quand il ferme et rouvre l'app.

Le token sauvegardé est un JWT valable **30 jours** (voir `docs/decisions.md` du backend). Quand le back le refuse (401 sur le polling des notifications : token expiré, ou déconnecté depuis un autre appareil), `NotificationsProvider` appelle `onSessionExpired`. `StackNavigator` vide alors la session (`logout`), revient sur Explorer et affiche l'alerte « Session expirée ».

| Slice | Fichier | Contenu |
|---|---|---|
| `user` | `reducers/user.ts` | Infos de l'utilisateur connecté |
| `app` | `reducers/app.ts` | État de l'app, gardé à la déconnexion : `onboardingDone`, `pendingInviteToken` (lien d'invitation ouvert avant la connexion) |

Pour ajouter un slice :

1. Créer `reducers/<nom>.ts` avec `createSlice`.
2. L'ajouter dans `combineReducers` dans `App.tsx`.
3. Le noter dans le tableau ci-dessus.

> Après un changement de la forme d'un slice, les anciennes données sauvegardées peuvent provoquer des erreurs : supprimer Expo Go des apps récentes, ou vider les données de l'app.

## Conventions de code

- **TypeScript** : chaque slice exporte le type de son state (ex. `UserState`).
- **Appels au backend** : voir [backend.md](backend.md).
- **Commentaires** : expliquer le *pourquoi* d'un choix, pas répéter ce que fait le code.
