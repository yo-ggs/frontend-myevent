# MyEvent – Frontend

Application mobile de **MyEvent**, pour organiser des événements entre proches (anniversaires, mariages, apéros, concerts…) : création d'events, invitations, fil de publications (posts, sondages, comptes à rebours), messagerie et notifications.

Projet de fin de formation La Capsule — Jennifer, Jean-Paul, Yazid, Yohann.

## Stack

- **Expo** (SDK 58) + **React Native** + **TypeScript**
- **React Navigation 6** : stack (connexion) + onglets (application)
- **Redux Toolkit** + **redux-persist** (sauvegarde dans AsyncStorage)
- **FontAwesome** pour les icônes

L'application est testée et présentée uniquement dans **Expo Go** (pas de build iOS / Android).

## Prérequis

- Node.js (version récente, LTS conseillée)
- Yarn : `npm install -g yarn`
- L'application **Expo Go** sur ton téléphone (App Store / Play Store)
- Le [backend](https://github.com/yo-ggs/backend-myevent) lancé sur ton ordinateur

## Installation

```bash
git clone https://github.com/yo-ggs/frontend-myevent.git
cd frontend-myevent
yarn install
cp .env.example .env   # puis mets l'IP de ton ordinateur dedans (voir docs/backend.md)
```

## Lancer l'application

```bash
yarn start      # démarre Expo, puis scanne le QR code avec Expo Go
```

```bash
yarn install   # installe Jest et la Testing Library
yarn test      # lance les tests (q pour quitter)
```

Le téléphone et l'ordinateur doivent être sur le **même réseau Wi-Fi**. Pour que l'app joigne le backend, voir [docs/backend.md](docs/backend.md).

## Documentation

| Document                                     | Contenu                                                        |
| -------------------------------------------- | -------------------------------------------------------------- |
| [CONTRIBUTING.md](CONTRIBUTING.md)           | Workflow Git, branches, pull requests, conventions de l'équipe |
| [docs/architecture.md](docs/architecture.md) | Organisation des dossiers, UI kit, navigation, store Redux     |
| [docs/backend.md](docs/backend.md)           | Comment l'app appelle l'API (URL, token, upload)               |
| [docs/decisions.md](docs/decisions.md)       | Choix techniques et leurs raisons                              |

La liste des routes de l'API est dans la doc du backend : [docs/api.md](https://github.com/yo-ggs/backend-myevent/blob/main/docs/api.md).

## Liens utiles

- Tâches et sprints : [Trello – Projet MyEvent](https://trello.com/b/de0VL2ny/projet-myevent)
- Schéma de la base : [FigJam – BDD](https://www.figma.com/board/0M5zqnUyMKZUEzvtNaUWEK/BDD)
- Dépôt backend : [yo-ggs/backend-myevent](https://github.com/yo-ggs/backend-myevent)
