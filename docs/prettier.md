# Formatage commun avec Prettier

Pour que tout le code de MyEvent soit écrit pareil, front et backend, chacun règle Prettier de la même façon dans VS Code. Le code se formate alors tout seul à chaque enregistrement.

**Pourquoi :** aujourd'hui, chacun formate à sa façon. Quand on enregistre le fichier d'un autre, VS Code le reformate en entier : la PR affiche des centaines de lignes modifiées pour quelques vraies lignes, et crée des conflits.

## Les règles de l'équipe

| Règle | Valeur |
| --- | --- |
| Guillemets | Simples : `'texte'` |
| Longueur maximale d'une ligne | 100 caractères |
| Virgule après le dernier élément d'une liste | Oui |

## 1. Installer l'extension Prettier

1. Dans VS Code, ouvrir l'onglet **Extensions** (`Cmd+Maj+X`, ou `Ctrl+Maj+X` sous Windows).
2. Chercher **Prettier - Code formatter** (éditeur : Prettier).
3. Cliquer sur **Installer**.

## 2. Régler Prettier

1. `Cmd+Maj+P` (ou `Ctrl+Maj+P`), puis taper **Preferences: Open User Settings (JSON)**.
2. Ajouter ces lignes entre les accolades `{ }` du fichier. S'il y a déjà des lignes, mettre une virgule à la fin de la dernière ligne existante avant de coller.

```json
"editor.formatOnSave": true,
"editor.defaultFormatter": "esbenp.prettier-vscode",
"[javascript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
"[typescript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
"[typescriptreact]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
"[json]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
"prettier.singleQuote": true,
"prettier.printWidth": 100,
"prettier.trailingComma": "all"
```

3. Enregistrer le fichier, puis `Cmd+Maj+P` → **Developer: Reload Window**.

Si une de ces lignes existe déjà dans le fichier, la remplacer au lieu de l'ajouter en double.

## 3. Vérifier que ça marche

Ouvrir un fichier `.js` ou `.tsx`, remplacer quelques `'` par des `"`, puis enregistrer (`Cmd+S`). Les `'` doivent revenir tout seuls.

Si rien ne change : clic droit dans le fichier → **Mettre le document en forme avec…** → **Configurer le formateur par défaut** → **Prettier**, puis recharger la fenêtre.

## 4. Après l'uniformisation du code

Une personne (Yohann) formate une fois tout le front et tout le backend avec ces règles, dans une PR à part.

**Avant :** chacun pousse son travail en cours et fait fusionner ses PR si possible.

**Après la fusion de cette PR,** dans `frontend-myevent` et dans `backend-myevent` :

```bash
git switch main
git pull
```

**Si tu as une branche commencée avant :** avant de récupérer `main`, ouvre chaque fichier que tu as modifié sur ta branche et enregistre-le (`Cmd+S`), pour qu'il soit formaté avec les mêmes règles. Ensuite :

```bash
git commit -am "formatage avec Prettier"
git merge main
```

Ainsi, les conflits ne portent plus que sur les vraies modifications.

## Commande d'uniformisation (pour Yohann)

À lancer une seule fois par repo, sur une branche à part, depuis un `main` à jour :

```bash
# Front (frontend-myevent)
npx prettier@3 --single-quote --print-width 100 --trailing-comma all --write "**/*.{js,ts,tsx}"

# Backend (backend-myevent)
npx prettier@3 --single-quote --print-width 100 --trailing-comma all --write "**/*.js"
```

Prettier ignore `node_modules` et les fichiers listés dans `.gitignore`. Ensuite, relancer les tests (`npx jest --watchAll=false` dans le front, `yarn test` dans le backend), commiter avec le message « formatage du projet avec Prettier », pousser et ouvrir la PR.

## Bon à savoir

- **Ces réglages valent pour tous tes projets** qui n'ont pas leur propre fichier `.prettierrc`. Si un projet en a un, ce sont ses règles qui s'appliquent.
- **Ne pas changer les règles** sans en parler à l'équipe : sinon les fichiers se reformatent à nouveau chez tout le monde.
- **Enregistrer sans formater**, si besoin : `Cmd+K` puis `S`.
