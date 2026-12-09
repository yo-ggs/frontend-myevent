# Formatage commun avec Prettier

Procédure pour installer un formatage commun (Prettier) dans le front **et** le backend, pour que tout le code de MyEvent soit écrit pareil, quel que soit l'éditeur de chacun.

## Pourquoi

Aucun réglage n'est partagé : chacun formate avec les réglages de son éditeur, ou pas du tout.

| Repo | Fichiers en guillemets simples | Fichiers en guillemets doubles |
| --- | --- | --- |
| frontend-myevent | 27 | 30 |
| backend-myevent | 10 | 13 |

Quand quelqu'un enregistre le fichier d'un autre, son éditeur le reformate en entier. Exemple réel : `Icon.tsx` affichait 146 lignes modifiées dans une PR pour 2 lignes réellement ajoutées, et a causé un conflit au moment du merge.

Ce qu'on met en place, dans chaque repo :

1. **Prettier dans le projet** (`devDependencies`) avec un fichier de règles `.prettierrc` : tout le monde a la même version et les mêmes règles après un simple `install`.
2. **Un hook Git** (`husky` + `lint-staged`) : à chaque `git commit`, les fichiers commités sont formatés automatiquement. Personne n'a rien à installer ni à penser, quel que soit son éditeur.
3. **L'extension Prettier recommandée dans VS Code** (facultatif) : le code se formate aussi à l'enregistrement.

## À décider ensemble avant de commencer

| Décision | Proposition | Pourquoi |
| --- | --- | --- |
| Guillemets | Simples (`'texte'`) | Aujourd'hui c'est à peu près 50/50 : peu importe le choix, tant que tout le monde suit le même |
| Point-virgule en fin de ligne | Oui | C'est déjà le cas dans presque tout le code |
| Longueur maximale d'une ligne | 100 caractères | Plus lisible sur les écrans larges que les 80 par défaut |
| Virgule après le dernier élément d'une liste | Oui (`"trailingComma": "all"`) | Ajouter un élément ne modifie qu'une ligne dans le diff, au lieu de deux |

Le fichier `.prettierrc` qui correspond à ces propositions (le même pour le front et le backend) :

```json
{
  "singleQuote": true,
  "semi": true,
  "printWidth": 100,
  "trailingComma": "all"
}
```

**Qui fait quoi :** une personne (Yohann) fait la mise en place et le formatage dans les deux repos (étapes 1 à 3). Les autres relisent et approuvent les PR tout de suite, puis font l'étape 4.

## Avant de commencer

Le formatage modifie presque tous les fichiers : il doit se faire quand plus personne n'a de travail en cours, sinon chacun aura des conflits partout.

- [ ] Chacun commite et pousse son travail en cours, et ouvre sa PR s'il ne l'a pas fait.
- [ ] Toutes les PR ouvertes sont relues et fusionnées dans `main`, dans les deux repos. Celles qui ne sont pas prêtes restent ouvertes : voir [Branches en cours](#branches-en-cours).
- [ ] Plus personne ne commite ni ne pousse sur `main` jusqu'à la fin de l'étape 3.
- [ ] La personne qui fait la mise en place fait `git switch main` puis `git pull` dans les deux repos, et vérifie avec `git status` qu'elle n'a aucune modification en attente.

Durée estimée : 30 à 45 minutes pour les étapes 1 à 3, 5 minutes par personne pour l'étape 4.

## Étape 1 – Mise en place dans le front

Cette étape ajoute les outils et les fichiers de réglage, sans reformater le code existant : le reformatage est un commit à part (étape 2).

**1. Créer la branche**

```bash
cd frontend-myevent
git switch main && git pull
git switch -c chore/prettier
```

**2. Installer les trois outils**

```bash
yarn add -D prettier husky lint-staged
```

- `prettier` : l'outil qui formate.
- `husky` : installe les hooks Git chez chacun au moment du `yarn install`.
- `lint-staged` : ne formate que les fichiers du commit, pas tout le projet.

**3. Créer `.prettierrc` à la racine**, avec les règles décidées ensemble (voir plus haut).

**4. Créer `.prettierignore` à la racine** : les fichiers que Prettier ne doit jamais toucher.

```text
node_modules
package-lock.json
yarn.lock
.expo
coverage
assets
```

**5. Installer le hook Git**

```bash
npx husky init
echo "npx lint-staged" > .husky/pre-commit
```

`npx husky init` crée le dossier `.husky/` et ajoute le script `"prepare": "husky"` dans `package.json`. Ce script est lancé automatiquement par chaque `yarn install` ou `npm install` : c'est lui qui installe le hook chez les autres.

> **Important :** la 2e commande doit être lancée avant le premier commit. Par défaut, `husky init` met `npm test` dans le hook, et dans le front `test` lance Jest en mode `--watchAll` : le commit resterait bloqué.

**6. Compléter `package.json`**

Ajouter deux scripts dans `"scripts"` (le script `prepare` y est déjà, ajouté par husky) :

```json
"format": "prettier --write .",
"format:check": "prettier --check ."
```

Puis ajouter ce bloc au même niveau que `"scripts"` : il dit à lint-staged quels fichiers formater au commit.

```json
"lint-staged": {
  "*.{js,jsx,ts,tsx,json}": "prettier --write"
}
```

**7. Créer le dossier `.vscode/` avec deux fichiers**

`.vscode/extensions.json` : VS Code proposera d'installer l'extension Prettier à l'ouverture du projet.

```json
{
  "recommendations": ["esbenp.prettier-vscode"]
}
```

`.vscode/settings.json` : Prettier devient le formateur du projet et formate à l'enregistrement. Les réglages par langage sont nécessaires, car ils l'emportent sur la ligne générale dans les réglages personnels de chacun.

```json
{
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.formatOnSave": true,
  "prettier.requireConfig": true,
  "[javascript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[typescript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[typescriptreact]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[json]": { "editor.defaultFormatter": "esbenp.prettier-vscode" }
}
```

**8. Ajouter une section dans `CONTRIBUTING.md`**

```markdown
## Formatage du code (Prettier)

- Les règles sont dans `.prettierrc` : ne pas les changer sans en parler à l'équipe.
- À chaque `git commit`, les fichiers commités sont formatés automatiquement (hook husky + lint-staged), quel que soit l'éditeur.
- Dans VS Code : installer l'extension Prettier proposée à l'ouverture du projet, pour formater à l'enregistrement.
- Formater tout le projet : `yarn format`. Vérifier sans modifier : `yarn format:check`.
- Procédure complète : [docs/prettier.md](docs/prettier.md).
```

**9. Commiter la configuration**

```bash
git add .
git commit -m "configuration de Prettier et du hook de commit"
```

Ce commit déclenche déjà le hook : si `package.json` ou un fichier de réglage est reformaté au passage, c'est normal.

## Étape 2 – Formatage de tout le front

On reformate tout le projet dans un commit qui ne contient **que** du formatage, pour qu'il soit facile à relire et à ignorer plus tard.

**1. Noter l'état des tests avant le formatage**

```bash
npx jest --watchAll=false
```

Noter le nombre de tests qui passent et qui échouent : le formatage ne doit rien changer à ce résultat.

**2. Formater tout le projet, puis vérifier**

```bash
yarn format
yarn format:check   # doit répondre "All matched files use Prettier code style!"
```

**3. Vérifier que rien n'est cassé**

```bash
npx jest --watchAll=false   # même résultat qu'au point 1
npx tsc --noEmit            # aucune nouvelle erreur
yarn start                  # l'app s'ouvre dans Expo Go
```

**4. Commiter le formatage seul**

```bash
git add .
git commit -m "formatage du projet avec Prettier"
```

**5. Dire à `git blame` d'ignorer ce commit** (facultatif, mais pratique)

Sans ça, `git blame` et GitHub afficheront ce commit comme dernier auteur de presque toutes les lignes.

```bash
git rev-parse HEAD > .git-blame-ignore-revs
git add .git-blame-ignore-revs
git commit -m "ignorer le commit de formatage dans git blame"
```

GitHub lit ce fichier automatiquement. En local, chacun peut l'activer une fois avec `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

**6. Pousser et ouvrir la PR**

```bash
git push -u origin chore/prettier
gh pr create --base main --fill
```

Pour la relecture : seul le 1er commit (la configuration) est à lire en détail. Le 2e ne fait que du formatage.

**7. Fusionner avec « Create a merge commit »**, pas avec « Squash and merge ». Avec un squash, les trois commits deviennent un seul, et l'identifiant enregistré dans `.git-blame-ignore-revs` n'existe plus sur `main`.

## Étape 3 – Même chose dans le backend

On refait les étapes 1 et 2 dans `backend-myevent`, avec les mêmes commandes et le même `.prettierrc`. Seuls les points ci-dessous changent.

| Point | Front | Backend |
| --- | --- | --- |
| Fichiers formatés au commit (`lint-staged`) | `"*.{js,jsx,ts,tsx,json}"` | `"*.{js,json}"` (pas de TypeScript) |
| `.prettierignore` | `node_modules`, `package-lock.json`, `yarn.lock`, `.expo`, `coverage`, `assets` | `node_modules`, `package-lock.json`, `yarn.lock`, `coverage`, `public`, `tmp` |
| Contenu du hook `.husky/pre-commit` | `npx lint-staged` | `npx lint-staged` aussi : on ne lance pas les tests à chaque commit, ils démarrent une base MongoDB et prendraient trop de temps |
| `.vscode/settings.json` | Avec `[typescript]` et `[typescriptreact]` | Les lignes `[javascript]` et `[json]` suffisent |
| Vérifier que rien n'est cassé | `npx jest --watchAll=false`, `npx tsc --noEmit`, `yarn start` | `yarn test`, puis `yarn start` et un appel à une route (par exemple `GET /users/me` depuis l'app ou Thunder Client) |

`bin/www` n'a pas d'extension : Prettier ne le formate pas, c'est normal.

Mêmes messages de commit, même branche `chore/prettier`, même fusion avec « Create a merge commit ».

## Étape 4 – Pour toute l'équipe, après le merge des deux PR

Chacun fait ces commandes une seule fois, dans `frontend-myevent` **et** dans `backend-myevent`.

**1. Récupérer `main` et installer**

```bash
git switch main
git pull
yarn install        # ou npm install : les deux installent Prettier et le hook
```

**2. Vérifier que le hook est installé**

```bash
git config core.hooksPath   # doit répondre .husky/_
```

Si la commande ne répond rien, relancer `yarn install`.

**3. Installer l'extension Prettier dans VS Code** (facultatif, mais conseillé)

- À l'ouverture du projet, VS Code propose « Installer les extensions recommandées » : cliquer sur Installer.
- Sinon : onglet Extensions, chercher **Prettier - Code formatter** (éditeur : Prettier), puis Installer.
- Ensuite : `Cmd+Maj+P` (ou `Ctrl+Maj+P`) → « Recharger la fenêtre ».

**4. Tester le hook sur une branche jetable**

```bash
git switch -c test-prettier
# dans un fichier .js ou .tsx, remplacer quelques ' par " puis enregistrer SANS formater
git commit -am "test du hook"
git show            # les guillemets doivent être redevenus simples
git switch main
git branch -D test-prettier
```

**5. Tester l'extension** : ouvrir un fichier, mettre des `"` à la place des `'`, enregistrer. Les `'` reviennent tout seuls.

**Ensuite, plus rien à faire.** Chaque commit est formaté automatiquement. Le seul réflexe à garder : faire `yarn install` après chaque `git pull` qui modifie `package.json`, comme déjà écrit dans [CONTRIBUTING.md](../CONTRIBUTING.md).

## Branches en cours

Une branche créée avant la mise en place doit être formatée avec les mêmes règles **avant** de récupérer `main`. Sinon, Git voit chaque ligne reformatée comme un conflit.

**Le cas à éviter :** un simple `git merge main` sur une branche ancienne. `main` a reformaté les mêmes fichiers que ta branche, donc presque chaque fichier que tu as touché sera en conflit.

**La bonne méthode, sur ta branche :**

```bash
git switch ma-branche
git fetch origin

# 1. Récupérer les règles de main, sans le reste
git checkout origin/main -- .prettierrc .prettierignore

# 2. Formater ta branche avec la même version de Prettier que main
git show origin/main:package.json | grep '"prettier"'   # ex. "prettier": "^3.6.2"
npx prettier@3.6.2 --write .                            # remplacer par la version affichée
git add .
git commit -m "formatage de la branche avec Prettier"

# 3. Récupérer main : seuls tes vrais changements peuvent encore entrer en conflit
git merge origin/main
yarn install
```

Après le point 2, les deux versions sont formatées de la même façon : les conflits ne portent plus que sur les lignes réellement modifiées des deux côtés.

**S'il reste un conflit de formatage** (même contenu, mise en forme différente) : garder ta version, puis lancer `yarn format` sur le fichier avant de terminer le merge.

## En cas de problème

| Ce qu'on voit | Cause probable | Solution |
| --- | --- | --- |
| Le commit reste bloqué ou lance les tests | Le hook contient encore `npm test`, mis par défaut par `husky init` | Remplacer le contenu de `.husky/pre-commit` par `npx lint-staged` |
| Le commit ne reformate rien | Le hook n'est pas installé (`git config core.hooksPath` ne répond rien) | Relancer `yarn install`, et vérifier que `package.json` contient `"prepare": "husky"` |
| `lint-staged: command not found` ou `prettier: command not found` | Les nouveaux paquets ne sont pas installés | `yarn install` (ou `npm install`) |
| `npx husky init` répond « not a git repository » | Commande lancée dans le mauvais dossier (par exemple `myevent/`) | Se placer dans `frontend-myevent` ou `backend-myevent`, là où se trouve le dossier `.git` |
| VS Code remet des guillemets doubles à l'enregistrement | Un autre formateur est réglé par défaut pour ce langage dans les réglages personnels | Clic droit dans le fichier → « Mettre le document en forme avec… » → « Configurer le formateur par défaut » → Prettier, puis recharger la fenêtre |
| L'extension ne fait rien | L'extension n'est pas installée ou est désactivée pour cet espace de travail | L'activer dans l'onglet Extensions, puis recharger la fenêtre. Le hook formate de toute façon au commit |
| Prettier modifie un fichier qu'il ne devrait pas toucher | Le fichier n'est pas dans `.prettierignore` | L'y ajouter, dans une PR |
| Besoin de commiter sans le hook, en urgence | — | `git commit --no-verify`, à éviter : le fichier ne sera pas formaté |

Après le commit, le fichier modifié par le hook est déjà dans le commit : lint-staged ajoute lui-même la version formatée. Il n'y a rien à recommiter.

**Pas encore réglé :** une partie de l'équipe utilise npm et l'autre Yarn, et `yarn.lock` est ignoré par Git. Chacun peut donc avoir une version légèrement différente de Prettier. C'est sans conséquence tant qu'elle reste en 3.x, mais ce sera à régler avec le choix d'un seul gestionnaire de paquets.
