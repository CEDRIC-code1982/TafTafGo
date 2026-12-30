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
| `npm run test:coverage` | Jest, 95 % minimum sur `packages/domain/src/`                      |

Base de données (Docker requis) :

```bash
npx supabase@3.6.0 start
npx supabase@3.6.0 db reset    # rejoue les migrations et le seed
npx supabase@3.6.0 test db     # tests pgTAP (RLS sur toutes les tables publiques)
bash supabase/tests/demo/load_demo_data.sh    # scripts de démonstration, base locale seulement ; demande psql
```

### Parcours de bout en bout

Les parcours critiques sont joués par [Maestro](https://maestro.mobile.dev) sur l'app compilée en Release, dans un simulateur iOS, avec la base Supabase locale. Ils se lancent à la main, avant chaque livraison sur `main` ; la CI ne les joue pas.

Il faut Xcode, Docker, Java 17 ou plus et Maestro 2.14.0.

```bash
npx supabase@3.6.0 start
npx supabase@3.6.0 migration up    # migrations absentes de la base locale
open -a Simulator
bash e2e/build_ios.sh              # à refaire quand le code de l'app change
bash e2e/run_ios.sh                # tous les parcours ; UDID puis parcours en arguments au besoin
```

- **Jamais en production** : l'app est compilée sans lire `.env`, avec l'adresse locale. `run_ios.sh` refuse de démarrer si le bundle ne vise pas la base locale ou contient l'adresse d'un projet Supabase hébergé.
- **Parcours** : se connecter et créer un groupe (`auth/`), rejoindre un groupe (`group/`), proposer un trajet puis y monter, valider un trajet (`trip/`), déclarer un remboursement (`settlement/`), supprimer son compte (`account/`).
- **Données** : les comptes de test sont en `@e2e.test`. Avant chaque lancement, seuls ces comptes et leurs groupes sont effacés de la base locale, puis `e2e/utils/load_test_data.sql` recrée le point de départ des parcours : un groupe par parcours, pour qu'ils passent dans n'importe quel ordre.
- **Simulateur** : l'app TafTafGo installée est remplacée, et le trousseau du simulateur est vidé avant chaque parcours.
- **Code de connexion** : il est lu dans la boîte mail locale (`http://127.0.0.1:54324`). Le modèle d'email de `supabase/templates/` ne sert qu'en local ; après une modification, il faut relancer Supabase (`stop` puis `start`).
- **Écrire un parcours** : un fichier `e2e/<feature>/<parcours>.flow.yaml`, qui part de `e2e/utils/launch_cleared_app.yaml`, ne sélectionne que par testID et attend un élément plutôt qu'une durée. Seuls les textes et boutons d'une alerte du téléphone, qui n'ont pas de testID, se cherchent par leur libellé.

## Architecture

Clean Architecture en trois couches : présentation (`src/features`, `src/components`), état (`src/state`, TanStack Query) et services (`src/services/data` et `src/services/infra` pour Supabase et les briques techniques). Le métier pur vit à part, dans le paquet `packages/domain` (`@taftafgo/domain`, workspace npm), que l'app branche dans `src/services/serviceContainer.ts`. Le détail et les conventions sont dans [CLAUDE.md](CLAUDE.md).

## Harness, modes et CI

Le projet est conçu pour être développé avec un agent de code autonome. Trois couches le bornent, de la plus proche de l'agent à la plus éloignée : les réglages de Claude Code, les hooks git, puis GitHub. Chaque couche suffit à arrêter ce qu'elle couvre, même si les autres sont contournées.

| Couche | Fichiers                                                          | Ce qu'elle fait                                                                                                                               |
| ------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent  | `.claude/settings.json`, `harness/hooks/hook.mjs`, `harness/lib/` | sandbox (écriture limitée au dépôt, réseau limité au registre npm), règles `deny`, hooks qui évaluent chaque commande et chaque accès fichier |
| Git    | `.husky/`, `harness/scripts/pre-*.mjs`, `commitlint.config.js`    | message de commit conforme, aucun secret ni mode DEV commité, harness modifié seulement avec son verrou, aucun push sur `main` ni `develop`   |
| GitHub | `.github/`, rulesets du dépôt                                     | PR obligatoire, checks requis, pas de force-push ni de suppression, même pour l'administrateur                                                |

### Modes

Le mode est écrit dans `harness/mode`.

- **LOCKED** (par défaut, et valeur versionnée) : toute écriture et toute commande git de l'agent passent par une confirmation humaine.
- **DEV** : l'agent travaille seul sur ses branches (add, commit, push, ouverture de PR avec `gh`). Le mode est signé par une clé locale (`~/.config/taftafgo/harness.key`, créée au premier déverrouillage, jamais versionnée) et expire seul.

| Commande                 | Qui              | Effet                                                              |
| ------------------------ | ---------------- | ------------------------------------------------------------------ |
| `npm run harness:unlock` | humain, terminal | passe en DEV pour 1 à 168 heures ; refusé dans une session d'agent |
| `npm run harness:lock`   | humain ou agent  | revient en LOCKED                                                  |
| `npm run harness:status` | tous             | affiche le mode et son échéance                                    |
| `npm run harness:relock` | humain, terminal | recalcule `harness/harness.lock` après une modification du harness |

Une ligne DEV n'est jamais commitée : `harness:unlock` exclut le fichier de l'index et le hook `pre-commit` la refuse.

### Invariants

Ils valent dans les deux modes et chacun a un test qui prouve le blocage (`npm run harness:test`).

| Invariant                                                                                                  | Où il est appliqué                                               |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Pas de push sur `main` ni `develop`, pas de force-push, pas de réécriture d'historique partagé, pas de tag | hook de l'agent, `pre-push`, rulesets GitHub                     |
| Pas de lecture, d'affichage ni de commit de secrets                                                        | `deny` et sandbox, hook de l'agent, `pre-commit`, gitleaks en CI |
| Aucune commande destructive ni écriture hors du dépôt                                                      | sandbox, hook de l'agent                                         |
| Aucune écriture vers un autre dépôt ni vers un hôte GitLab                                                 | hook de l'agent, `pre-push`                                      |
| L'agent ne lance pas `harness:unlock` et ne modifie pas le harness                                         | `deny`, sandbox, hook de l'agent, verrou vérifié en CI           |

Le verrou `harness/harness.lock` contient l'empreinte des fichiers du harness et des configurations qui le soutiennent (`CLAUDE.md`, ESLint, Jest, TypeScript, dependency-cruiser, commitlint, gitleaks). Toute modification sans `harness:relock` fait échouer `harness:check`, en local comme en CI. Une modification du harness se fait donc par un humain, dans une PR à part.

Après chaque modification d'un fichier du domaine (`src/services/domain/`, `tests/services/domain/`, `packages/domain/`), le hook `PostToolUse` lance `npm run test:domain` et renvoie un échec à l'agent, qui doit corriger avant de continuer. La commande lancée est celle du script `test:domain` de `package.json`, hors du verrou : déplacer le domaine ne demande pas de toucher au harness.

### Branches

- `main` ne reçoit que les versions livrées, par une PR depuis `develop` que l'humain fusionne.
- `develop` est la branche d'intégration et la branche par défaut.
- Chaque implémentation part de `develop` à jour, sur une branche `<type>/<slug>` (`feat`, `fix`, `chore`, `refact`, `perf`, `test`, `docs`, `ci`) :

```bash
git fetch origin
git switch --no-track -c feat/mon-sujet origin/develop
git push -u origin HEAD
```

- Une PR vers `develop` se fusionne en squash (historique linéaire) : son titre (`<type>: <intitulé>`) devient le message du commit, son corps la description.
- Une PR de `develop` vers `main` se fusionne par un commit de merge, qui garde le lien avec les commits de `develop`.
- La branche est supprimée après la fusion ; le rebase est désactivé sur le dépôt.
- Aucune attribution à un outil d'IA (trailer `Co-authored-by`, mention « Generated with ») dans les commits ni dans les PR : GitHub l'afficherait comme contributeur. commitlint la refuse en local, `pr-title.yml` la refuse dans le corps et dans chaque commit de la PR.

### Intégration continue

| Workflow       | Déclencheur                         | Jobs                                                                                                                                                                                                                                                                                                                                                                          |
| -------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`       | PR et push vers `develop` ou `main` | `typecheck`, `lint`, `architecture`, `test`, `harness`, `secrets` (gitleaks sur tout l'historique), `bundle-secrets` (gitleaks et recherche de clés serveur dans le bundle exporté), `edge-functions` (`deno lint` et `deno check`, sans effet tant qu'il n'y a pas de fonction), `supabase` (migrations rejouées, lint SQL, tests pgTAP, essai des scripts de démonstration) |
| `pr-title.yml` | ouverture ou modification d'une PR  | `pr-title` : commitlint sur le titre, qui deviendra le message du squash ; aucune attribution d'outil dans le corps ni dans les commits                                                                                                                                                                                                                                       |
| `release.yml`  | tag `vX.Y.Z` ou lancement manuel    | `supabase-deploy` (migrations et Edge Functions en production, sur tag ou profil `production`), puis `eas-build` : déclenche le build EAS dans le cloud, sans attendre (aucun runner macOS)                                                                                                                                                                                   |
| `audit.yml`    | chaque lundi ou lancement manuel    | `audit` : vulnérabilités connues des dépendances livrées (`audit-ci`, seuil haut), informatif                                                                                                                                                                                                                                                                                 |
| `backup.yml`   | chaque lundi ou lancement manuel    | `db-backup` : dump des rôles, du schéma et des données, chiffré avec `age`, gardé 30 jours en artifact                                                                                                                                                                                                                                                                        |

Ces dix jobs (`typecheck`, `lint`, `architecture`, `test`, `harness`, `secrets`, `bundle-secrets`, `edge-functions`, `supabase`, `pr-title`) sont les checks requis par les rulesets de `develop` et `main`. Les actions tierces sont épinglées par SHA, et Dependabot les met à jour chaque semaine, comme les dépendances npm, par des PR vers `develop`. Gitleaks est installé depuis son binaire open source, dont le checksum est vérifié, plutôt que par son action GitHub, qui est sous licence commerciale et contacte un service tiers.

### Secrets

Aucun secret n'est versionné ni embarqué dans l'app.

| Valeur                                                             | Où                                                    | Utilisée par   |
| ------------------------------------------------------------------ | ----------------------------------------------------- | -------------- |
| `EXPO_TOKEN`                                                       | GitHub, environnement `production`, secret            | `release.yml`  |
| `SUPABASE_DB_URL` (URL du _session pooler_, avec mot de passe)     | GitHub, environnement `production`, secret            | `backup.yml`   |
| `BACKUP_AGE_RECIPIENT` (clé publique `age`)                        | GitHub, environnement `production`, variable          | `backup.yml`   |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`                    | GitHub, environnement `production`, secret            | `release.yml`  |
| `SUPABASE_PROJECT_REF`                                             | GitHub, environnement `production`, variable          | `release.yml`  |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | EAS, environnements `preview` et `production`         | build de l'app |
| `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_SENTRY_ENVIRONMENT`         | EAS, environnements `preview` et `production`         | build de l'app |
| `SENTRY_ORG`, `SENTRY_PROJECT`                                     | EAS, environnements `preview` et `production`         | build de l'app |
| `SENTRY_AUTH_TOKEN`                                                | EAS, environnements `preview` et `production`, secret | build de l'app |

L'adresse d'envoi des plantages (`EXPO_PUBLIC_SENTRY_DSN`) est publique : elle permet d'envoyer un rapport, jamais d'en lire un. Sans elle, l'app fonctionne et n'envoie rien. `SENTRY_AUTH_TOKEN` est un vrai secret : il sert pendant le build à envoyer les _source maps_, qui rendent les rapports lisibles, et n'entre pas dans l'app. `SENTRY_ORG`, `SENTRY_PROJECT` et `SENTRY_AUTH_TOKEN` vont ensemble : avec les deux premières sans le jeton, ou si l'envoi des _source maps_ échoue, le build s'arrête. `SENTRY_DISABLE_AUTO_UPLOAD=true` le laisse passer, avec des rapports illisibles.

La clé `age` doit être une clé classique (`age1…`) : depuis sa version 1.4, `age-keygen` crée par défaut une clé post-quantique (`age1pq1…`), que la version d'`age` installée par `backup.yml` ne sait pas utiliser.

```bash
age-keygen -pq=false -o ~/chemin/vers/cle.txt   # la clé privée
age-keygen -y ~/chemin/vers/cle.txt             # la clé publique, pour BACKUP_AGE_RECIPIENT
```

La clé privée reste hors de GitHub, avec une copie dans un gestionnaire de mots de passe : sans elle, les sauvegardes sont illisibles.

Sans `SUPABASE_DB_URL` ni `BACKUP_AGE_RECIPIENT`, `backup.yml` réussit sans rien sauvegarder et l'annonce dans un avertissement.

### Rapports de plantage

L'app envoie à Sentry ses plantages et ses erreurs inattendues. Une erreur du code JavaScript passe d'abord par un filtre qui ne garde qu'une liste de champs autorisés (`src/services/infra/crashReporting/eventFilter.ts`).

Un plantage du code natif et un blocage de l'app sur Android **ne passent pas par ce filtre**. Leur rapport contient aussi un identifiant d'installation tiré au hasard, l'identifiant, la langue et le fuseau horaire du téléphone, et le message brut de l'erreur. Ils arrivent donc jusqu'à Sentry, et ce sont les réglages du compte qui les retirent avant l'enregistrement. À créer dans « Security & Privacy » avant le premier build qui envoie des rapports :

| Réglage                                    | Méthode | Données                                     | Source                                                                                             |
| ------------------------------------------ | ------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Adresse IP                                 | —       | —                                           | option « Prevent Storing of IP Addresses »                                                         |
| Identifiant d'installation                 | Remove  | Anything                                    | `$user.id`                                                                                         |
| Ville déduite de l'adresse IP              | Remove  | Anything                                    | `$user.geo.**`                                                                                     |
| Identifiant, langue et fuseau du téléphone | Remove  | Anything                                    | une règle pour chacun : `contexts.device.id`, `contexts.device.locale`, `contexts.device.timezone` |
| Langue et fuseau, rangés à part            | Remove  | Anything                                    | une règle pour chacun : `contexts.culture.locale`, `contexts.culture.timezone`                     |
| Adresses et liens dans un message d'erreur | Replace | Email Addresses, IP Addresses, Auth in URLs | `$error.value`                                                                                     |
| Code de connexion dans un message d'erreur | Replace | Regex Matches, `code=[^&\s]+`               | `$error.value`                                                                                     |

Une règle ne vaut que pour les rapports reçus après sa création. Après un premier plantage provoqué, ouvrir le JSON du rapport et vérifier que rien de tout cela n'y figure. Un message natif qui citerait autre chose, comme un prénom, ne serait pas reconnu par ces règles.

### Supprimer un compte

Une personne supprime son compte elle-même, par la fonction `delete_my_account`. Son nom, son adresse, sa semaine et ses jours prévus sont effacés, et elle quitte tous ses groupes. Les trajets qu'elle conduisait sont annulés s'ils sont à venir, ou passés mais pas encore validés ; ses places dans les trajets à venir des autres sont libérées. Les autres trajets passés et les montants restent au nom d'un « Ancien membre », car les comptes de ses collègues en dépendent. Un groupe où plus personne n'a de compte est effacé en entier.

**Ne jamais supprimer un compte depuis le tableau de bord Supabase** : la ligne disparaîtrait sans annuler les trajets, sans passer la main à un autre admin et sans effacer les groupes vides. Pour le faire à la main, dans le SQL Editor :

```sql
select private.delete_account('<id du compte>');
```

Une personne qui n'a plus l'app peut le demander par e-mail. La réponse est due sous un mois :

1. Vérifier que la demande vient de l'adresse du compte. L'expéditeur affiché se falsifie : répondre à cette adresse et attendre sa confirmation.
2. Relever l'id du compte dans Supabase, « Authentication » → « Users », puis lancer la requête ci-dessus.
3. Effacer de la boîte Gmail de l'app les codes envoyés à cette adresse (recherche `in:sent to:<adresse>`), puis vider la corbeille.
4. Confirmer la suppression par e-mail.

### Traiter un signalement

« Signaler un problème », dans l'app, ouvre un e-mail vers la boîte de l'app. Les règles que chacun accepte sont dans `docs/conditions.html`. Lire la boîte au moins une fois par semaine ; les stores attendent une réponse rapide.

1. Retrouver le groupe et ses membres dans le SQL Editor, en remplaçant `nom du groupe` par un seul mot simple de ce nom, sans apostrophe :

   ```sql
   select g.cpg_id, g.cpg_name, p.prf_user_id, p.prf_first_name, u.email, m.mbr_role, m.mbr_left_at
     from public.carpool_group g
     join public.member m on m.mbr_group_id = g.cpg_id
     join public.profile p on p.prf_user_id = m.mbr_user_id
     join auth.users u on u.id = p.prf_user_id
     where g.cpg_name ilike '%nom du groupe%'
     order by g.cpg_id, m.mbr_joined_at;
   ```

2. Vérifier que la personne qui écrit est bien membre du groupe : son adresse est dans la liste. Sinon, lui demander d'écrire depuis l'adresse de son compte, sans rien dire de ce groupe ni de ses membres. L'expéditeur affiché peut être falsifié : répondre à l'adresse du compte, jamais à une autre adresse de réponse.
3. Si les règles ne sont pas respectées, choisir la mesure la plus légère qui suffit. L'app ne permet pas de changer un prénom ou un nom de groupe : un nom remplacé le reste.

   ```sql
   update public.profile set prf_first_name = 'Membre', prf_updated_at = now()
     where prf_user_id = '<id du compte>';
   update public.carpool_group set cpg_name = 'Groupe' where cpg_id = '<id du groupe>';
   ```

   Dans un cas grave ou répété, supprimer le compte. La suppression est définitive et efface l'adresse de la personne :
   - noter d'abord son adresse, donnée par la requête de l'étape 1 ;
   - sauf urgence, lui écrire la raison et attendre sa réponse quelques jours ;
   - lancer `private.delete_account`, comme ci-dessus ;
   - annuler le code d'invitation du groupe, pour qu'elle ne revienne pas avec un nouveau compte, puis demander à l'admin d'en créer un autre et de ne pas le lui donner :

   ```sql
   update public.invitation_code set icd_revoked_at = now()
     where icd_group_id = '<id du groupe>' and icd_revoked_at is null;
   ```

4. Répondre à la personne qui a signalé. Écrire à la personne concernée ce qui a été fait et pourquoi, sans dire qui a signalé, et lui proposer de répondre.

Ces échanges s'effacent avec ceux des membres, chaque année (voir « Durées de conservation »).

Rien ne filtre les prénoms ni les noms de groupe au moment où ils sont écrits : seule leur longueur est vérifiée. Apple demande un filtre pour les contenus écrits par les membres (règle 1.2). À trancher avant d'envoyer l'app sur l'App Store : une courte liste de mots refusés par le serveur, ou une explication dans les notes de relecture.

### Durées de conservation

Chaque nuit, la base efface seule :

| Quoi                                                      | Quand                        | Tâche                        |
| --------------------------------------------------------- | ---------------------------- | ---------------------------- |
| Les essais de codes d'invitation                          | après 30 jours               | `purge-old-entries`          |
| Les jours prévus déjà passés                              | après 7 jours                | `purge-old-entries`          |
| Les comptes jamais terminés (ni prénom ni groupe)         | 30 jours après leur création | `delete-unfinished-accounts` |
| Les notifications envoyées et le journal des tâches       | après 7 jours                | `purge-notifications`        |
| Les adresses de notification que l'app ne renouvelle plus | après 90 jours               | `purge-notifications`        |

Un compte terminé mais **inactif depuis deux ans** se supprime à la main. L'activité est l'ouverture de l'app avec du réseau. Le vérifier chaque trimestre ; aucun compte ne peut être concerné avant fin 2028.

1. Lister les comptes concernés, dans le SQL Editor :

   ```sql
   select u.id, u.email,
       greatest(u.created_at, u.last_sign_in_at, max(s.refreshed_at) at time zone 'UTC') as last_activity
     from auth.users u
     left join auth.sessions s on s.user_id = u.id
     group by u.id
     having greatest(u.created_at, u.last_sign_in_at, max(s.refreshed_at) at time zone 'UTC')
       < now() - interval '2 years'
     order by last_activity;
   ```

2. Prévenir chaque personne par e-mail, 30 jours avant. Lui demander d'ouvrir l'app, de s'y connecter si besoin et d'y rester connectée, ou de répondre au message : une déconnexion efface la session, et la date trouvée peut alors être trop ancienne.
3. Au bout de 30 jours, relancer la requête et relire les réponses. Supprimer seulement les comptes encore listés et sans réponse, avec `private.delete_account`, même s'il reste de l'argent dû ou des trajets à venir.

Le reste s'entretient aussi à la main, rien ne le fait tout seul :

- **chaque mois** : dans la boîte Gmail de l'app, effacer les codes de connexion envoyés (dossier « Messages envoyés »), puis vider la corbeille ;
- **chaque trimestre** : vérifier dans le SQL Editor qu'aucun compte jamais terminé n'est resté. Un compte impossible à supprimer n'arrête pas la tâche, qui paraît donc réussie ; la raison est dans les journaux Postgres de la nuit. Cette requête doit afficher `0` :

  ```sql
  select count(*) from auth.users u
    where private.is_account_unfinished(u.id, now() - interval '2 days');
  ```

- **chaque année** : dans la boîte Gmail, effacer les échanges avec les membres vieux de plus d'un an, puis vider la corbeille ;
- **une fois, et après toute restauration** : dans Supabase, « Authentication » puis « Audit Logs », couper l'écriture du journal des connexions dans la base.

### Pages publiques

Le dossier `docs/` est publié tel quel par GitHub Pages depuis `main` : tout ce qu'on y met est public. Il contient les conditions d'utilisation, la politique de confidentialité et la page « Supprimer mon compte », que les stores demandent. L'app ouvre les deux premières aux adresses données par `src/core/webPages`.

Les membres sont prévenus des conditions par e-mail, en copie cachée pour que personne ne voie les adresses des autres :

- **première version** : le jour de sa mise en ligne, envoyer le lien à tous ceux qui ont déjà un compte, car l'app ne la montre qu'au moment d'indiquer son prénom ;
- **changement qui compte pour eux** : 15 jours avant sa mise en ligne.

Pour activer la publication : « Settings » → « Pages » → « Deploy from a branch », branche `main`, dossier `/docs`. Ensuite, chaque livraison sur `main` met les pages à jour.

**Une PR qui change les données enregistrées, leur durée, qui les voit ou un service externe met à jour `docs/confidentialite.html`** et sa date.

`docs/entreprise/` est une démonstration de l'espace entreprise, avec des données fictives : cet espace n'existe pas encore dans l'app. Rien n'est envoyé ni enregistré sur un serveur, les essais restent dans l'onglet.

- **L'ouvrir sur le Mac** : `open docs/entreprise/index.html`, sans serveur.
- **La mettre chez un autre hébergeur** : copier le dossier entier, qui ne dépend d'aucun autre fichier, puis changer le lien dans `docs/index.html` et l'adresse attendue par le test « is linked from the home page ». L'ancienne copie reste en ligne tant que `docs/entreprise/` n'est pas supprimé (supprimer alors aussi `tests/docs/entreprise/`).
- **La modifier** : données dans `data.js`, règles d'affichage des chiffres et contrôle du logo dans `logic.js`, teintes lisibles tirées des couleurs de la charte dans `colours.js`, écrans dans `views.js`, navigation et actions dans `app.js`. Les tests sont dans `tests/docs/entreprise/`.

### Compte de démonstration

Les personnes qui valident l'app pour les stores ne reçoivent pas le code de connexion. Deux comptes se connectent donc avec un mot de passe, le même pour les deux :

- `taftafgo.app+alix@gmail.com`, le compte principal : un remboursement à payer, un à confirmer, un trajet à valider ;
- `taftafgo.app+charlie@gmail.com`, pour essayer la suppression du compte.

Ils sont dans le groupe « Équipe Démo », avec quatre membres fictifs, sans lien avec les vrais groupes.

| Quand                                                                                             | Script                              |
| ------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Juste avant chaque envoi à un store, et au plus toutes les 4 semaines                             | `supabase/demo/load_demo_data.sql`  |
| Pendant une validation, si Charlie a été supprimé, a quitté le groupe ou a changé de mot de passe | `supabase/demo/restore_charlie.sql` |
| Pendant une validation, si Alix a été supprimé, a quitté le groupe ou a changé de mot de passe    | `supabase/demo/load_demo_data.sql`  |

**En dehors de ce dernier cas, ne jamais lancer `load_demo_data.sql` pendant une validation** : il efface ce que la personne est en train de regarder. `restore_charlie.sql` ne touche ni à Alix, ni au groupe, ni aux trajets des autres, ni au mot de passe commun. Si le compte de Charlie existe encore, il est supprimé puis recréé : les trajets à venir que Charlie proposait sont annulés, comme pour toute suppression de compte. Les 4 semaines viennent du trajet à valider, qui disparaît au bout de 31 jours.

Copier le script, le coller dans Supabase, « SQL Editor », puis « Run ». Supabase peut demander de confirmer, car les scripts effacent des comptes de démonstration.

```bash
pbcopy < supabase/demo/load_demo_data.sql
pbcopy < supabase/demo/restore_charlie.sql
```

Résultat de `load_demo_data.sql` :

- **un mot de passe** : il est nouveau, montré une seule fois et valable pour les deux comptes. Le ranger dans le gestionnaire de mots de passe, puis le saisir dans App Store Connect et dans la Play Console. Il ne va jamais dans le dépôt ;
- **« inchangé »** : le mot de passe donné aux stores marche toujours ;
- **« Groupes gardés »** : 0 en temps normal. Sinon, une autre personne est dans un groupe où était un compte de démonstration : ce groupe n'a pas été effacé.

Résultat de `restore_charlie.sql` :

- **« Charlie recréé »** : le compte est de retour, avec le même mot de passe ;
- **« Charlie était déjà là, rien n'a changé »** : il n'y avait rien à faire ;
- **erreur `DEMO_NOT_FOUND`** : il manque Alix, le groupe ou le mot de passe commun. Lancer `load_demo_data.sql`.

Après une erreur, quel que soit le script, rien n'a changé.

**Couper l'accès ou changer le mot de passe** : lancer ceci dans le SQL Editor. Une session déjà ouverte tient encore une heure au plus, avec le réglage par défaut. Le prochain lancement de `load_demo_data.sql` donne un nouveau mot de passe, à saisir dans les deux stores.

```sql
begin;
update auth.users set encrypted_password = ''
  where email in ('taftafgo.app+alix@gmail.com', 'taftafgo.app+charlie@gmail.com');
delete from auth.sessions where user_id in (
  select id from auth.users
    where email in ('taftafgo.app+alix@gmail.com', 'taftafgo.app+charlie@gmail.com')
);
commit;
```

Dans Supabase, laisser activés la connexion par e-mail, « Confirm email » et « Secure email change » : sans ce dernier, quelqu'un qui a le mot de passe pourrait changer l'adresse du compte.

### Restaurer une sauvegarde

Une sauvegarde contient encore les comptes supprimés depuis sa création. La restaurer les fait revenir : **il faut rejouer ces suppressions** avant de rouvrir l'app.

Ce qui a été essayé, le 29 décembre 2026, sur la base locale et avec la sauvegarde de la veille : le déchiffrement, le chargement, le nombre de lignes de chaque table, le total du journal, les protections du journal et la demande d'un code de connexion par un compte restauré. Cette sauvegarde était petite (deux comptes, une ligne de journal). **Pas encore essayé** : le chargement dans un nouveau projet Supabase, le rejeu des suppressions et une sauvegarde qui contient des téléphones.

#### Préparer les fichiers

Les fichiers déchiffrés contiennent de vraies données personnelles, et `.gitignore` ne les couvre pas : travailler dans un dossier privé, hors du dépôt.

1. Télécharger la sauvegarde. GitHub la garde 30 jours.

   ```bash
   mkdir -m 700 ~/taftafgo-restauration
   gh run list --workflow backup.yml --limit 5   # relever le numéro du run
   gh run download <run> -n supabase-backup-<run> -D ~/taftafgo-restauration
   cd ~/taftafgo-restauration
   ```

2. La déchiffrer. L'avertissement d'`age` sur les clés post-quantiques n'est pas une erreur.

   ```bash
   age -d -i ~/chemin/vers/cle.txt backup.tar.gz.age | tar -xz   # roles.sql, schema.sql, data.sql
   ```

3. Vérifier que `data.sql` contient bien les comptes : `grep -c '^COPY "auth"."users"' data.sql` affiche `1`.
4. Retirer les tables vides du fichier. Sans cela, le chargement s'arrête sur `permission denied for table buckets_vectors` : Supabase réserve cette table interne, vide chez nous, et refuse même un chargement de zéro ligne.

   ```bash
   awk '/^COPY / && !f {h=$0; f=1; next} f==1 && /^\\\.$/ {f=0; next} f==1 {print h; f=2} /^\\\.$/ {f=0} {print}' data.sql > data_sans_vides.sql
   ```

#### Restaurer dans un nouveau projet

`psql` ne vient pas avec la CLI Supabase : il faut l'installer.

1. Si la base actuelle répond encore, garder la liste de ses comptes : c'est elle qui dira lesquels ont été supprimés.

   ```bash
   psql "<URL de la base actuelle>" -At -c "select id from auth.users order by id" > ~/taftafgo-restauration/comptes_actuels.txt
   ```

2. Créer un projet Supabase vide et y rejouer les migrations, qui recréent les tables, les droits et les tâches programmées. Se placer dans le dépôt, sur le commit de `main` qui était en production le jour de la sauvegarde.

   ```bash
   npx supabase@3.6.0 link --project-ref <référence du nouveau projet>
   npx supabase@3.6.0 db push --remote
   ```

3. **Couper les tâches programmées avant de charger les données** : certaines tournent chaque minute et enverraient des notifications aux vrais téléphones.

   ```bash
   psql "<URL de la nouvelle base>" -c "select cron.alter_job(jobid, active := false) from cron.job"
   ```

4. Charger les données, en une seule transaction et sans déclencheurs. À la moindre erreur, rien n'est chargé.

   ```bash
   psql "<URL de la nouvelle base>" --single-transaction --variable ON_ERROR_STOP=1 \
     --command "set session_replication_role = replica" --file ~/taftafgo-restauration/data_sans_vides.sql
   ```

5. Revenir sur `main` à jour et relancer `db push --remote` pour les migrations suivantes. Elles peuvent créer des tâches, qui démarrent actives : relancer aussitôt la commande de l'étape 3.
6. Rejouer les suppressions : pour chaque compte de la sauvegarde absent de `comptes_actuels.txt`, lancer `select private.delete_account('<id du compte>');`. Si la base d'origine est perdue, les suppressions faites depuis la sauvegarde (une semaine au plus, si la dernière a réussi) ne peuvent pas être retrouvées : prévenir les membres, et supprimer à nouveau les comptes de ceux qui le demandent.
7. Comparer les comptes et les totaux avec la sauvegarde, puis réactiver les tâches : `select cron.alter_job(jobid, active := true) from cron.job;`. Ensuite, `select jobname, schedule, active from cron.job order by jobname;` doit en lister huit, toutes actives, dont `close-due-months` (la clôture) et `delete-unfinished-accounts`.
8. Refaire les réglages de l'authentification (SMTP, modèle d'e-mail, journal des connexions coupé) dans le nouveau projet, et mettre à jour les secrets ci-dessus. L'adresse et la clé du projet changent : il faut aussi un nouveau build de l'app.
9. Effacer les fichiers : `rm -rf ~/taftafgo-restauration`.

#### Répéter la restauration en local

À lancer depuis le dépôt, Docker ouvert ; la base locale est effacée. **Pendant l'essai, ne jamais lancer `link` ni `db push`, ni ajouter `--linked`, `--remote` ou `--db-url`** : ce sont eux qui atteignent la production.

1. Recréer la base locale à la dernière migration en production le jour de la sauvegarde, puis couper ses tâches.

   ```bash
   npx supabase@3.6.0 start
   npx supabase@3.6.0 db reset --version <version de la migration>
   docker exec -i supabase_db_taftafgo psql -U postgres --no-psqlrc -v ON_ERROR_STOP=1 \
     -c "select cron.alter_job(jobid, active := false) from cron.job" -c "select jobname, active from cron.job"
   ```

2. Charger les données.

   ```bash
   docker exec -i supabase_db_taftafgo psql -U postgres --no-psqlrc --single-transaction -v ON_ERROR_STOP=1 \
     -f - < ~/taftafgo-restauration/data_sans_vides.sql
   ```

3. À partir de la version `20270106120000`, effacer aussitôt les téléphones de la copie avec `delete from private.phone;`, et ne jamais y réactiver une tâche.
4. Comparer avec `data.sql` le nombre de lignes de chaque table et la somme de `lge_amount_cents` (journal) et de `trf_amount_cents` (virements). Vérifier que `begin; delete from public.ledger_entry; rollback;` est refusé avec `APPEND_ONLY`.
5. Demander un code de connexion pour sa propre adresse : le mail arrive dans la boîte locale, `http://127.0.0.1:54324`, et ne part pas sur Internet.
6. Tout effacer, la base locale comprise.

   ```bash
   rm -rf ~/taftafgo-restauration
   npx supabase@3.6.0 stop --no-backup
   ```

### Quotas et risques

| Service                      | Limite                                                                                                                           | Conséquence pour le projet                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| EAS, plan gratuit            | environ 15 builds Android et 15 iOS par mois, 45 min par build, file d'attente basse priorité                                    | les builds ne partent que sur tag ou à la main ; chiffres à confirmer sur la page de tarifs d'Expo                 |
| Supabase, plan gratuit       | projet mis en pause après une semaine sans activité, 500 MB de base, aucune sauvegarde téléchargeable                            | la sauvegarde hebdomadaire maintient une activité et pallie l'absence de sauvegarde                                |
| Sentry, plan gratuit         | 5 000 erreurs par mois, un seul utilisateur, rapports gardés 30 jours                                                            | au-delà, les rapports sont perdus jusqu'au mois suivant ; l'app n'envoie une même erreur qu'une fois par lancement |
| GitHub Actions, dépôt public | minutes gratuites sur les runners standard, 10 GB de cache, workflows planifiés désactivés après 60 jours sans activité du dépôt | `backup.yml` peut s'arrêter pendant une longue pause du projet : le relancer depuis l'onglet Actions               |
| Artifacts                    | publics pour qui a accès au dépôt                                                                                                | les sauvegardes sont chiffrées avant l'envoi                                                                       |
