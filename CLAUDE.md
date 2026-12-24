# TafTafGo — consignes pour l'agent

Application mobile de covoiturage entre collègues. Projet personnel, développé seul.

## Stack

- Expo (SDK 58, React Native, TypeScript strict), builds EAS dans le cloud, aucun dossier `ios/` ni `android/` versionné.
- TanStack Query pour l'état serveur, Zod pour valider ce qui entre, `neverthrow` pour les erreurs.
- Supabase (plan gratuit) : Postgres, Auth, RLS par groupe, pg_cron pour la clôture mensuelle, calculée en SQL dans une seule transaction (pas d'Edge Function).
- Expo évolue vite : avant d'utiliser une API Expo, EAS ou React Native, lire la doc de la version installée (`https://docs.expo.dev/versions/v58.0.0/`) plutôt que de se fier à sa mémoire. Installer un paquet Expo avec `npx expo install`.

## Règles métier

- Le prix d'un trajet est partagé entre **tous** les participants, conducteur compris.
- Aller et retour sont indissociables : une participation couvre les deux.
- Les montants sont des centimes entiers, jamais des euros en virgule flottante.
- Chaque passager paie sa part arrondie au centime supérieur et le conducteur absorbe l'écart (8,00 € à 3 : 2,67 € pour chaque passager, 2,66 € pour le conducteur). Seul `splitTripCost` (`packages/domain/src/trip/helper.ts`) divise un montant ; ESLint refuse toute autre division d'un montant.
- Un trajet coûte de 1 € à 30 € et compte 9 participants au plus : ce plancher garantit au conducteur une part positive ou nulle.
- Une PR qui touche au partage, aux montants ou à la clôture porte la ligne « Règle des centimes : vérifiée », suivie des tests qui la couvrent (modèle de PR).
- La clôture mensuelle se fait **côté serveur**, en SQL, avec une fonction testée : le plus gros débiteur paie le plus gros créancier, donc toujours moins de virements que de personnes. Un virement passe d'à payer à déclaré payé, puis à confirmé.
- Les montants qui comptent sont calculés par le serveur ; l'app ne fait qu'afficher ou prévisualiser.

## Architecture

```
src/
├── features/<feature>/screens/<Écran>/   <Écran>View.tsx (pur), <Écran>Screen.tsx (conteneur),
│                                         hooks/use<Écran>ViewModel.ts, styles.ts, types.ts, index.ts
├── components/                           composants partagés (dont ScreenStateView, Skeleton)
├── hooks/  navigation/
├── state/                                hooks TanStack Query qui appellent les services
├── services/
│   ├── data/<domaine>/                   implémente les repositories du domaine (Supabase)
│   ├── infra/<techno>/                   services techniques génériques, un par techno
│   ├── utils/
│   └── serviceContainer.ts               seul point d'assemblage ports ↔ implémentations
├── core/                                 env (validation Zod), thème
├── locales/  types/
└── bootstrap.ts
tests/                                    miroir exact de src/
packages/domain/                          paquet @taftafgo/domain (workspace npm) : règles métier pures
├── src/<domaine>/                        types.ts déclare entités, erreurs et ports
├── src/index.ts                          entrée complète, importée par serviceContainer.ts seul
├── src/types.ts                          entités, erreurs et ports, pour le reste de l'app
└── tests/                                miroir de packages/domain/src/
supabase/                                 migrations, tests pgTAP, Edge Functions
```

Sens des dépendances : `features → state → @taftafgo/domain ← services/data, services/infra`.

- La présentation passe toujours par `state/`. Elle n'importe jamais `services/` ; du domaine, elle n'importe que `@taftafgo/domain/types` (entités, erreurs, ports).
- `state/` obtient les services par `useServices()` : un hook de requête joue le rôle d'un thunk. Pas de Redux tant qu'il n'y a pas d'état client global.
- Le domaine n'importe que lui-même et `neverthrow` : ni React, ni Expo, ni Supabase, ni TanStack. Il déclare dans son `types.ts` les ports dont il a besoin.
- Le domaine est le paquet `packages/domain` (`@taftafgo/domain`, workspace npm), réutilisable hors de l'app. Seul `serviceContainer.ts` importe `@taftafgo/domain` ; le reste de `src/` passe par `@taftafgo/domain/types`, et rien n'importe un fichier interne du paquet.
- `infra/` ne connaît aucun concept métier. Un seul service par techno importe la librairie concernée (ex. seul `infra/supabase` importe `@supabase/*`).
- `data/<domaine>/` : `<domaine>Repository.ts`, `tables.ts`, `mappers.ts`, `apiSchemas.ts` (schémas Zod des DTO, jamais exposés hors de `data/`). Interfaces en vocabulaire métier, aucune règle métier.
- Services créés par factory : `createXService(params): XService`, méthodes privées dans la closure.
- Chaque méthode de service renvoie un `Result` ; aucune exception ne traverse une frontière de couche.
- Le cache des requêtes est gardé 7 jours sur l'appareil (`state/persistence/queryPersister.ts`), dans le stockage MMKV d'`infra/storage`, seul importeur de `react-native-mmkv`. Il est chiffré en AES-256 avec une clé tirée par `infra/crypto` au premier lancement et gardée dans le trousseau par `infra/secureStore` ; sans clé lisible, le cache n'est pas ouvert, jamais écrit en clair. Les données d'une requête restent sérialisables en JSON (ni `Date`, ni classe) ; incrémenter `QUERY_CACHE_BUSTER` quand leur forme change.
- Les frontières sont vérifiées par `npm run check:arch` (`.dependency-cruiser.cjs`).

### Écrans : View, Screen, ViewModel

- Chaque écran se découpe en trois : `<Écran>View.tsx` affiche, `hooks/use<Écran>ViewModel.ts` prépare, `<Écran>Screen.tsx` branche l'un sur l'autre (et la navigation, le moment venu).
- La View est pure : elle ne reçoit que des props et n'importe ni `state/`, ni un hook de données, ni le ViewModel, ni la navigation, ni TanStack (règle `views-stay-pure`). Les types qu'elle partage avec le ViewModel vont dans `types.ts`.
- Le ViewModel lit les hooks de `state/` et livre à la View des données prêtes à afficher (libellés formatés, montants mis en forme).
- L'état d'un écran est l'union `ScreenState` (`src/types/screenState.ts`) : `loading`, `empty`, `error` (avec l'erreur, le dernier cache et sa date `cachedAt`, et `retry`), `ready`. `toScreenState` (dans `state/`) la tire d'une requête TanStack, `mapScreenState` convertit ses données.
- Le composant partagé `ScreenStateView` affiche ces états (squelette, vide, carte d'erreur avec « Réessayer », bannière hors connexion sur les données en cache) : un écran ne fournit que ses rendus `loading`, `empty` et `ready`.
- Tests : la View se teste état par état avec des props ; le ViewModel avec de faux ports (`tests/utils/fakeServices.tsx`), sans réseau.

## Conventions de code

- Code et identifiants en anglais. **Commentaires en anglais**, toujours. Docs, commits et PR en français.
- Pas d'`enum` : un objet `as const` et un type du même nom. Pas d'`any` (`unknown` à la place), pas d'assertion `!`, pas de `var`, pas de `forEach` (`for...of`).
- Fonctions fléchées `const f = () => {}`, accolades obligatoires, ligne vide avant un `return` précédé d'une instruction, ternaire réservé aux affectations.
- Exports nommés, pas d'export par défaut. Imports relatifs dans `src/` et `packages/`, imports via `@/` dans `tests/`. Librairies externes d'abord, puis fichiers locaux, chacun par ordre alphabétique.
- Nommage : types en PascalCase, variables et fonctions en camelCase (verbe en tête, `is`/`are` pour un booléen), constantes globales en SCREAMING_SNAKE_CASE, tableaux au pluriel.
- Composants : `const MyScreen = (props: MyScreenProps) => {}`, fichiers `.tsx` de 200 lignes maximum, styles dans `styles.ts` via `getStyles(theme)`, jamais de couleur en dur.
- testID `<scope>.<élément>` en snake_case, suffixe `_button`, `_input`, `_toggle`, `_tab` ou `_item` pour un élément actionnable, racine d'écran `<scope>.screen`, item de liste `<scope>.<item>_<id métier>`.
- Formulaires : react-hook-form + Zod.
- SQL : tables au singulier en CONSTANT_CASE (`TRIP`), colonnes préfixées d'un trigramme (`TRP_PRICE_CENTS`), table d'association nommée d'après les deux tables (`TRIP_MEMBER`).
- **Zéro log** : `console.*` est interdit (`no-console` en erreur). Une erreur remonte comme `Result` jusqu'à l'écran qui l'affiche.
- **Aucun secret dans l'app** : tout ce qui est dans le bundle peut être extrait. Seules la clé `sb_publishable_` et l'URL Supabase y entrent, lues par `src/core/env` (qui refuse toute autre clé). La sécurité repose sur les politiques RLS, pas sur l'app.
- Avant d'ajouter une dépendance : déjà présente ? maintenue, compatible avec la version d'Expo ? Puis signaler l'ajout.

## Tests

- Jest, dans `tests/` en miroir de `src/` : `src/a/b.ts` → `tests/a/b.test.ts`. Un paquet garde ses tests dans `packages/<paquet>/tests/`, en miroir de son `src/`, avec des imports relatifs.
- Couverture minimale de 95 % sur `packages/domain/src/` (`jest.config.js`).
- Le domaine se teste avec de faux ports, sans réseau.
- Base de données : tests pgTAP dans `supabase/tests/database/`. Toute table du schéma `public` doit activer RLS et avoir au moins une politique ; chaque politique est testée avec un utilisateur d'un autre groupe.

## Commandes

```bash
npm run verify          # typecheck + lint + format:check + check:arch + test:coverage
npm run typecheck
npm run lint
npm run check:arch
npm test
npx supabase@3.6.0 start   # base locale (Docker requis)
npx supabase@3.6.0 test db
```

Lancer `npm run verify` avant de déclarer une tâche terminée.

## Git

- `main` reçoit uniquement les versions livrées, par une PR depuis `develop` que l'humain fusionne. Aucun travail ne se fait sur `main`.
- `develop` est la branche d'intégration et la branche par défaut du dépôt. Elle est protégée, comme `main` : on ne pousse jamais dessus directement.
- Une branche par implémentation, créée depuis `develop` à jour (`git fetch origin` puis `git switch --no-track -c <type>/<slug> origin/develop` : sans suivi de `develop`, et le sandbox interdit d’écrire `.git/config`), puis une PR vers `develop`. Le premier `git push -u origin HEAD` pose le suivi de la branche elle-même.
- Branche `<type>/<slug>`, type parmi `feat`, `fix`, `chore`, `refact`, `perf`, `test`, `docs`, `ci` (attention : `refact`, pas `refactor`).
- Commits de branche : message libre, clair, commençant par un type. Titre de PR `<type>: <intitulé en français>` : il devient le message du squash.
- Fusion en squash, branche supprimée après la fusion.
- Aucune attribution d'outil dans les commits, PR ou fichiers (commitlint la refuse).

## Harness

Voir la section « Harness, modes et CI » du README. En bref :

- Le mode (`DEV` ou `LOCKED`) est dans `harness/mode`. En LOCKED, toute écriture et toute commande git passent par une confirmation.
- Les invariants (pas de push sur `main` ni `develop`, pas de force-push, pas de secrets, rien hors du dépôt) valent dans les deux modes.
- L'agent ne modifie jamais `.claude/`, `harness/` ni `.husky/`, et ne lance jamais `harness:unlock`. Un blocage du harness se signale à l'humain ; on ne le contourne pas.
