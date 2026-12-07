# Architecture

## Organisation des dossiers

```
frontend-myevent/
├── index.js            Point d'entrée : enregistre App auprès d'Expo (ne pas modifier)
├── App.tsx             Racine de l'app : store Redux, persistance, navigation
├── app.json            Configuration Expo (nom, icônes, orientation…)
├── reducers/           Un fichier par slice Redux (voir plus bas)
│   └── user.ts
├── assets/             Icônes et images de l'app
└── docs/               Cette documentation
```

Dossiers à créer au fil des fonctionnalités :

| Dossier | Contenu |
|---|---|
| `screens/` | Un fichier par écran, nommé `<Nom>Screen.tsx` (ex. `SignInScreen.tsx`) |
| `components/` | Composants réutilisés par plusieurs écrans (boutons, inputs, carte event, header) |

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

Les écrans de détail (détail d'un event, messagerie…) s'ajoutent dans le Stack, au-dessus des onglets.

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
