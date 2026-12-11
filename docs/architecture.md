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
        ├── Créer
        ├── Notifications
        └── Profil
```

Les écrans de détail (détail d'un event, messagerie…) s'ajoutent dans le Stack, au-dessus des onglets : la barre d'onglets n'y est donc pas visible.

Les écrans et leurs paramètres sont déclarés dans [types/navigation.ts](../types/navigation.ts). Cas particulier : `Invite` reçoit `title`, `visibility` et `inviteToken` en paramètres, passés par MyEventScreen qui a déjà chargé l'event. Chaque event a un `inviteToken`, généré à sa création.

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

| Slice | Fichier | Contenu |
|---|---|---|
| `user` | `reducers/user.ts` | Infos de l'utilisateur connecté |

Pour ajouter un slice :

1. Créer `reducers/<nom>.ts` avec `createSlice`.
2. L'ajouter dans `combineReducers` dans `App.tsx`.
3. Le noter dans le tableau ci-dessus.

> Après un changement de la forme d'un slice, les anciennes données sauvegardées peuvent provoquer des erreurs : supprimer Expo Go des apps récentes, ou vider les données de l'app.

## Conventions de code

- **TypeScript** : chaque slice exporte le type de son state (ex. `UserState`).
- **Appels au backend** : voir [backend.md](backend.md).
- **Commentaires** : expliquer le *pourquoi* d'un choix, pas répéter ce que fait le code.
