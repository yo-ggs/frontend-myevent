# 7/12/2026 Inititalisation du frontend :

A été fait :

- yarn create expo-app <u>**my-app**</u> --template blank (Le projet “myapp” est maintenant généré.)
- yarn start

Installation modules principaux

- yarn add @react-navigation/native@6
- npx expo install react-native-screens react-native-safe-area-context

---

Stack navigation

- yarn add @react-navigation/native-stack@6

---

Tab navigation

- yarn add @react-navigation/bottom-tabs@6

## fontawesome

yarn add @fortawesome/react-fontawesome @fortawesome/fontawesome-svg-core @fortawesome/free-solid-svg-icons

## Initialisation Typescript

yarn create expo-app -t expo-template-blank-typeScript myapp

## initilisation React OAuth2 | Google

- Installer le module OAuth2
  yarn add @react-oauth/google@latest

- Installer le module JWT (Une petite bibliothèque utilitaire qui sert à décoder les jetons de sécurité JWT)
  yarn add jwt-decode

## initialisation redux et redux persist

yarn add react-redux @reduxjs/toolkit
yarn add redux-persist

# Workflow Github

## Les règles de base

Personne ne travaille directement sur main. main contient toujours du code qui fonctionne.
Une branche par fonctionnalité ou par correction, courte et ciblée (ex. feature/login, fix/connexion-db).

Tout arrive sur main par une Pull Request (PR), relue par au moins un coéquipier.

On met sa branche à jour avec main souvent, pour éviter les gros conflits.

Le cycle complet, en commandes

1. Avant de commencer : partir d'un main à jour

### git switch main # ou : git checkout main

### git pull # récupère le travail des autres

2. Créer sa branche

### git switch -c feature/creation-evenement

(checkout et switch font la même chose pour changer de branche. switch est la commande plus récente et plus claire, mais les deux marchent.)

3. Travailler et commiter régulièrement

### git status # voir ce qui a changé

### git add routes/events.js # ou : git add . (tout)

### git commit -m "Ajout de la route POST /events"

Fais des petits commits avec des messages clairs plutôt qu'un seul énorme à la fin.

4. Pousser sa branche sur GitHub

### git push -u origin feature/creation-evenement # la 1re fois

### git push # les fois suivantes

5. Ouvrir la Pull Request
   Sur GitHub, un bandeau « Compare & pull request » apparaît. Clique dessus, décris ce que tu as fait et ajoute un coéquipier en reviewer.

Avec le GitHub CLI, si tu l'as installé :

### gh pr create --base main --fill

6. Review puis merge
   Le reviewer lit le code, commente ou approuve.
   Si on te demande des corrections : tu modifies sur la même branche, tu fais commit puis push, et la PR se met à jour toute seule.
   Une fois la PR approuvée : bouton « Merge pull request » sur GitHub, puis « Delete branch ».

7. Revenir sur main et nettoyer

### git switch main

### git pull # récupère ton merge

### git branch -d feature/creation-evenement # supprime la branche locale

Puis on repart à l'étape 2 pour la tâche suivante.

Mettre sa branche à jour pendant qu'on travaille
Si un coéquipier a mergé quelque chose sur main pendant que tu bosses :

### git switch main

### git pull

### git switch feature/creation-evenement

### git merge main

Pour un conflit :

Ouvre les fichiers signalés. VS Code affiche les blocs <<<<<<< / >>>>>>> avec des boutons « Accept Current / Incoming / Both ».
Garde le bon code, puis :
git add .
git commit # finalise le merge
git push

Commandes utiles au quotidien
Besoin Commande

### git branch # Voir sur quelle branche je suis

### git branch -a # Voir toutes les branches, y compris celles sur GitHub

### git fetch # Récupérer les nouvelles branches des autres

### git switch nom-de-sa-branche # Aller sur la branche d'un coéquipier

### git log --oneline --graph # Voir l'historique

### git stash puis git stash pop # Mettre de côté du travail non commité

## Lancer les tests

Après avoir récupéré le code (`git pull`) :

```bash
yarn install   # installe Jest et la Testing Library
yarn test      # lance les tests (q pour quitter)
```

À configurer une fois sur GitHub (recommandé)
Dans le dépôt, va dans Settings → Branches → Add branch protection rule sur main :

✅ Require a pull request before merging
✅ Require approvals (1 suffit)

Sans ces réglages, la règle « on ne pousse pas sur main » ne tient que si chacun la respecte. Avec, GitHub refuse les pushes directs. Ajoute aussi tes collaborateurs dans Settings → Collaborators s'ils n'y sont pas déjà.

Conventions à fixer en équipe

Noms de branches : feature/..., fix/..., chore/...

Ne jamais commiter .env. Ton .gitignore l'exclut déjà, c'est bien. Mets plutôt les noms des variables (sans les valeurs) dans .env.example pour que les autres sachent quoi créer.

Après un pull qui modifie package.json, chacun relance yarn install.
Si vous avez aussi un dépôt frontend, le même workflow s'applique à chaque dépôt séparément.

Je peux en faire une page à partager avec ton équipe si tu veux.
