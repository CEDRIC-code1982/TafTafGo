# TafTafGo

Le design system de TafTafGo, l'app de covoiturage entre collègues : qui vient au bureau, qui conduit, qui doit combien. Ce document est la référence unique pour coder l'app : les maquettes illustrent, ce fichier et `tokens.json` décident.

## Principes

- **Convivial, mais fiable.** On parle à des collègues qui se connaissent, sur un ton léger. Mais on gère de l'argent : chiffres nets, calculs visibles, aucune ambiguïté sur qui doit quoi.
- **Une action principale par écran.** Un seul bouton plein `primary`. Le reste est tonal (`primary-soft`) ou texte.
- **Montrer le calcul.** Chaque montant partagé affiche sa division (« 8,00 € ÷ 4 = 2,00 € chacun »).
- **L'état avant le décor.** Chaque écran a ses états vide, chargement et erreur ; les données en cache restent lisibles, grisées, avec leur heure.

## Ton et contenu

- Français, tutoiement, phrases courtes. Majuscule en début de phrase uniquement.
- Boutons à la première personne ou à l'infinitif : « Je conduis », « Monter », « J'ai payé », « Réessayer ».
- Montants : virgule décimale, deux décimales, espace insécable avant l'euro : `12,00 €`. Toujours en chiffres tabulaires.
- Heures sur 24 h avec deux points : `08:05`. Dates : « Jeudi 17 décembre ».
- `·` sépare deux informations de même rang (« Départ 08:05 · retour 17:45 »).
- Aucun emoji, aucun point d'exclamation dans l'interface.
- Les messages d'erreur disent ce qui s'est passé et ce qui va se passer (« On réessaie dès que le réseau revient »).

## Couleur

Deux couleurs d'identité, rien de plus :

- **Indigo** `primary` : la confiance. Actions, sélection, focus.
- **Jaune marquage** `accent` : la bonne humeur. Logo, rôle conducteur, avatars, ce qui attend une action.

Règles :

- Le texte sur `accent` est toujours `on-accent`, jamais blanc.
- `success`, `warning-ink` et `danger` portent un sens, jamais une décoration, et vont toujours avec une icône ou un libellé.
- Chaque paire texte/fond respecte 4,5:1 dans les deux thèmes ; les contours de champ (`border-control`) et les icônes 3:1.
- Thème sombre : mêmes rôles, valeurs inversées. On ne code jamais une couleur en dur, on passe par le token.

## Typographie

- **Bricolage Grotesque** (famille `display`, Google Fonts, 700–800) pour les titres : chaleureuse sans être enfantine.
- **Inter** (famille `text`, Google Fonts, 400–600) pour tout le reste.
- Les montants et heures utilisent `font-variant-numeric: tabular-nums` pour que les chiffres s'alignent.
- Un seul `title-xl` par écran, précédé de son `eyebrow` (la date) quand l'écran est daté.

## Espacements, rayons, tailles

- Grille de 4 px : `space-1` à `space-8`. Marge latérale d'écran `space-5`, padding de carte `space-4`.
- Rayons généreux : `radius-lg` pour les cartes, `radius-pill` pour les boutons et puces.
- Toute cible tactile fait au moins `touch-min` (44 px) ; boutons pleins et champs `control-height` (52 px).
- Pas d'ombre portée : la hiérarchie vient des surfaces (`surface-app` sous `surface-card`) et des contours `shadow-selected`, `shadow-attention`, `shadow-hairline`.

## Iconographie

- Icônes au trait, 24 px, trait 2 px, extrémités et angles arrondis, couleur `currentColor`.
- Toujours accompagnées d'un libellé, sauf bouton icône seul avec `aria-label` (fermer).
- Le logo vit dans le groupe d'assets **Logos** : l'icône d'app complète et le symbole seul (pour le splash et l'écran de connexion). On ne le redessine pas, on ne change pas ses couleurs.

## Mouvement

- Le splash « Taf, taf… go ! » (1,8 s) ne se joue qu'au démarrage à froid ; au retour du fond, on affiche directement Jour J.
- Ailleurs, transitions courtes (150–250 ms) et utiles uniquement : apparition des cartes, changement d'état d'un bouton.
- Si « réduire les animations » est activé : fondus simples, aucun déplacement.

## Composants

- **Button** : principal, tonal, contour, texte, danger.
- **Chip** : rôle (Conducteur, Passager) et statut (à payer, réglé).
- **Field** : champ libellé avec aide et état focus.
- **TimeField** : champ d'heure, ouvre le sélecteur du téléphone.
- **TripCard** : la carte d'une voiture du jour, élément central de l'app.

Pour React Native, chaque token devient une constante du thème (`theme.color.primary`, `theme.space[4]`…), générée depuis `tokens.json` plutôt que recopiée à la main.
