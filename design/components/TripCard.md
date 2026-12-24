# TripCard

La carte d'une voiture du jour : qui conduit, à quelle heure, qui est monté, combien ça coûte, et l'action possible pour moi.

Anatomie, de haut en bas :

1. **Conducteur** : avatar `avatar-lg` en `primary`, « Léa conduit » en `body-strong`, horaires en `caption` chiffres tabulaires. Puce `Passager` « Ta voiture » si j'y suis inscrit.
2. **Places** : avatars passagers `avatar` sur `accent`, places libres en cercle pointillé, compteur « 1 place libre » en `caption`.
3. **Pied** : séparé par un filet `border`. Le calcul (« 8,00 € ÷ 4 = 2,00 € chacun ») à gauche, l'action à droite.

États :

| État | Rendu | Action |
|---|---|---|
| Places libres | carte `surface-card` | Button `tonal` « Monter » |
| Ma voiture | `shadow-selected` + puce « Ta voiture » | Button `danger` « Me retirer » |
| Complète | compteur « Complet » | aucune |
| Je conduis | puce `driver` | « Modifier » en Button `text` |
| Annulée | puce `cancelled` « Annulé », sans compteur de places, « Rien à payer » ; vue par ses passagers seuls | aucune |

Règles :

- Padding `space-4`, rayon `radius-lg`, écart interne `space-3`.
- Le prix affiché est toujours celui du trajet entier ; la part par personne n'apparaît qu'avec le calcul complet.
- Les initiales des avatars ne remplacent pas les noms : le nom complet est donné aux lecteurs d'écran.

Le consommateur fournit : le conducteur, les horaires, la liste des passagers, le nombre de places, le prix, le statut de l'utilisateur et les actions.
