# Button

Bouton en pilule pour toute action, en six variantes selon son poids dans l'écran.

| Variante | Fond / texte | Quand |
|---|---|---|
| `primary` | `primary` / `on-primary` | L'action principale de l'écran, une seule. |
| `accent` | `accent` / `on-accent` | Action principale posée sur une carte à fond `primary` (« Partager le code »). |
| `tonal` | `primary-soft` / `on-primary-soft` | Action fréquente mais secondaire (« Monter »). |
| `outline` | transparent, contour 2 px `primary` | Alternative à l'action principale (« Créer un nouveau groupe »). |
| `text` | transparent / `primary` | Action discrète, lien d'action. |
| `danger` | transparent / `danger` | Action qui retire ou annule (« Me retirer »). |

Règles :

- Hauteur `control-height` (52 px) en pleine largeur, `touch-min` (44 px) dans une carte.
- Libellé `label` ou `body-strong`, à l'infinitif ou à la première personne.
- Désactivé : opacité 0,38 et pas d'action ; préférer expliquer pourquoi plutôt que désactiver sans raison.
- Pressé : légère réduction d'échelle (0,98) et assombrissement du fond.

Le consommateur fournit : le libellé, l'action, et pour un bouton icône seul un `accessibilityLabel`.
