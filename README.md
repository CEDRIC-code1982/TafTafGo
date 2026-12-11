# TafTafGo

Application mobile de covoiturage entre collègues : on propose un trajet domicile-travail (aller et retour), les collègues du groupe s'y inscrivent, le prix est partagé entre tous les participants, conducteur compris, et la clôture du mois calcule les virements minimaux pour solder les comptes.

## Démarrer

Prérequis : Node 24 (`.nvmrc`), npm 11. Docker uniquement pour lancer Supabase en local.

```bash
npm ci
cp .env.example .env      # puis renseigner l'URL Supabase et la clé publishable
npm start                 # serveur de développement Expo
```

Le fichier `.env` n'est jamais versionné. Il ne contient que des valeurs publiques (`EXPO_PUBLIC_*`) : tout ce qui est dans l'app peut être extrait du binaire, donc aucun secret n'y entre.

## Vérifier

```bash
npm run verify    # typecheck, lint, format, architecture, tests + couverture
```

| Commande                | Rôle                                                               |
| ----------------------- | ------------------------------------------------------------------ |
| `npm run typecheck`     | `tsc --noEmit` en mode strict                                      |
| `npm run lint`          | ESLint (conventions de code, zéro log), aucun avertissement toléré |
| `npm run format:check`  | Prettier                                                           |
| `npm run check:arch`    | dependency-cruiser : frontières de la Clean Architecture           |
| `npm run test:coverage` | Jest, 95 % minimum sur `src/services/domain/`                      |

Base de données (Docker requis) :

```bash
npx supabase@3.6.0 start
npx supabase@3.6.0 db reset    # rejoue les migrations et le seed
npx supabase@3.6.0 test db     # tests pgTAP (RLS sur toutes les tables publiques)
```

## Architecture

Clean Architecture en trois couches : présentation (`src/features`, `src/components`), état (`src/state`, TanStack Query) et services (`src/services/domain` pour le métier pur, `src/services/data` et `src/services/infra` pour Supabase et les briques techniques). Le détail et les conventions sont dans [CLAUDE.md](CLAUDE.md).
