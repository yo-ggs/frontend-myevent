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
- **compteurs « events créés » / « participations »** : chargés une fois à l'ouverture avec `GET /users/me`, qui renvoie `stats: { created, participations }`. Tant que le back ne répond pas, ils restent à `00`.

Les boutons de l'écran :

| Bouton | Ce qu'il fait |
|---|---|
| Modifier | Ouvre une [EditModal](../components/event/EditModal.tsx) (bouton « Confirmer » grâce à la prop `saveLabel`) pré-remplie avec le prénom et le nom. « Changer la photo » ouvre la galerie : la photo choisie s'affiche en aperçu dans l'avatar, mais n'est envoyée qu'au clic sur Confirmer (Annuler n'envoie rien, et la sélection est oubliée à la réouverture). Confirmer appelle `PUT /users/me`, puis, si une photo a été choisie, `PUT /users/me/avatar` en formulaire (champ `photo`, avec le `fetch` d'`expo/fetch` comme pour la couverture d'un event). Chaque réponse passe dans `updateProfile`. En cas d'erreur, le message du back s'affiche dans la modale, qui reste ouverte. |
| Modifier mon mot de passe | Ouvre une EditModal avec 3 champs masqués (`secureTextEntry`), vides à chaque ouverture : mot de passe actuel, nouveau, confirmation. La confirmation est vérifiée dans l'app seulement (elle n'est pas envoyée au back). Confirmer appelle `PUT /users/me/password` avec `currentPassword` et `newPassword`, ferme la modale et affiche une alerte « Mot de passe modifié ». Un mauvais mot de passe actuel (403) affiche le message du back dans la modale. Rien à mettre à jour dans Redux : le token ne change pas. |
| Se déconnecter | Appelle `POST /users/signout` (le back remplace le token, l'ancien ne marche plus), puis `logout()` et retour à Explorer. Si le back ne répond pas, l'appareil est déconnecté quand même. Pas de modale de confirmation. |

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
