# Chip

Puce compacte qui donne un rôle ou un statut, jamais une action.

| Variante | Fond / texte | Sens |
|---|---|---|
| `driver` | `accent` / `on-accent` | Conducteur du trajet. |
| `passenger` | `primary-soft` / `on-primary-soft` | Passager, « ta voiture ». |
| `cancelled` | `warning-bg` / `warning-ink-strong` | Trajet annulé, vu par ses passagers. |
| `due` | texte `warning-ink` | Montant à payer. |
| `settled` | texte `success` + icône coche | Remboursement réglé et confirmé. |

Règles :

- Style `chip` (12 px, 600), padding 4–5 px × 10 px, `radius-pill`.
- Une puce ne remplace pas un bouton : elle n'est pas cliquable.
- Un statut porte toujours un mot explicite, la couleur seule ne suffit pas.

Le consommateur fournit : la variante et le libellé.
