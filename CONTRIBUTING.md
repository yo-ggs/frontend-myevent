# Contribuer au projet

Règles de travail de l'équipe sur ce dépôt. C'est le même fonctionnement que sur le dépôt backend.

## Les règles de base

- **Personne ne travaille directement sur `main`.** `main` contient toujours du code qui fonctionne.
- **Une branche par fonctionnalité ou par correction**, courte et ciblée.
- **Tout arrive sur `main` par une Pull Request (PR)**, relue par au moins un coéquipier.
- **On met sa branche à jour avec `main` souvent**, pour éviter les gros conflits.

## Conventions

| Sujet | Convention |
|---|---|
| Noms de branches | `feature/...` (nouvelle fonctionnalité), `fix/...` (correction), `chore/...` (config, outils, doc) |
| Messages de commit | Courts, clairs, au présent : `ajout de l'écran de connexion` |
| Gestionnaire de paquets | **Yarn uniquement** (pas de `npm install`, pour ne pas créer de `package-lock.json`) |
| Paquets Expo (`expo-…`, ou librairie native) | `npx expo install <paquet>` plutôt que `yarn add` : il passe aussi par Yarn, mais choisit la version compatible avec notre SDK Expo |
| Ajouter une librairie | `npx expo install <paquet>` plutôt que `yarn add` : Expo choisit la version compatible avec le SDK (et utilise Yarn tout seul) |
| Librairies natives | Seulement celles incluses dans **Expo Go** : l'app n'a pas de build natif. Vérifier sur la page de la librairie dans la [doc Expo](https://docs.expo.dev/versions/latest/) |
| Secrets | Jamais de secret dans le front : tout ce qui est dans l'app peut être lu. Les clés restent dans le `.env` du backend |
| TypeScript | `npx tsc --noEmit` ne doit afficher aucune erreur avant d'ouvrir une PR |
| Documentation | Une PR qui ajoute un écran, un onglet ou un reducer met à jour [docs/architecture.md](docs/architecture.md) |

Après un `git pull` qui modifie `package.json`, chacun relance `yarn install`.

## Le cycle complet

### 1. Partir d'un `main` à jour

```bash
git switch main
git pull                              # récupère le travail des autres
```

### 2. Créer sa branche

```bash
git switch -c feature/ecran-connexion
```

> `git checkout` et `git switch` font la même chose pour changer de branche. `switch` est plus récent et plus clair.

### 3. Travailler et commiter régulièrement

```bash
git status                            # voir ce qui a changé
git add screens/SignInScreen.tsx      # ou : git add . (tout)
git commit -m "ajout de l'écran de connexion"
```

Faire des petits commits avec des messages clairs plutôt qu'un seul énorme à la fin.

### 4. Pousser sa branche sur GitHub

```bash
git push -u origin feature/ecran-connexion   # la 1re fois
git push                                     # les fois suivantes
```

> Le nom après `origin` doit être **exactement** celui de ta branche (`git branch` pour le vérifier).

### 5. Ouvrir la Pull Request

Sur GitHub, un bandeau « Compare & pull request » apparaît : clique dessus, décris ce que tu as fait et ajoute un coéquipier en reviewer.

Avec le GitHub CLI :

```bash
gh pr create --base main --fill
```

Avant de demander une review : l'app se lance dans Expo Go sans erreur, `npx tsc --noEmit` passe, et la doc est à jour.

### 6. Review puis merge

- Le reviewer lit le code, commente ou approuve.
- Si des corrections sont demandées : modifier sur la même branche, commit, push. La PR se met à jour toute seule.
- Une fois la PR approuvée : « Merge pull request » sur GitHub, puis « Delete branch ».

### 7. Revenir sur `main` et nettoyer

```bash
git switch main
git pull                                      # récupère ton merge
git branch -d feature/ecran-connexion         # supprime la branche locale
```

Puis on repart à l'étape 2 pour la tâche suivante.

## Mettre sa branche à jour pendant qu'on travaille

Si un coéquipier a mergé quelque chose sur `main` entre-temps :

```bash
git switch main
git pull
git switch feature/ecran-connexion
git merge main
```

### En cas de conflit

1. Ouvrir les fichiers signalés. VS Code affiche les blocs `<<<<<<<` / `>>>>>>>` avec les boutons « Accept Current / Incoming / Both ».
2. Garder le bon code, puis :

```bash
git add .
git commit                            # finalise le merge
git push
```

> Conflit dans `yarn.lock` : garder la version de `main`, puis relancer `yarn install` pour le régénérer.

## Commandes utiles au quotidien

| Besoin | Commande |
|---|---|
| Voir sur quelle branche je suis | `git branch` |
| Voir toutes les branches, y compris sur GitHub | `git branch -a` |
| Récupérer les nouvelles branches des autres | `git fetch` |
| Aller sur la branche d'un coéquipier | `git switch nom-de-sa-branche` |
| Voir l'historique | `git log --oneline --graph` |
| Mettre de côté du travail non commité | `git stash` puis `git stash pop` |
| Relancer Expo en vidant le cache | `npx expo start -c` |

## Protection de `main` sur GitHub (à configurer une fois)

Dans le dépôt : **Settings → Branches → Add branch protection rule** sur `main` :

- ✅ Require a pull request before merging
- ✅ Require approvals (1 suffit)

Sans ces réglages, la règle « on ne pousse pas sur `main` » ne tient que si chacun la respecte. Avec, GitHub refuse les pushes directs. Les collaborateurs s'ajoutent dans **Settings → Collaborators**.
