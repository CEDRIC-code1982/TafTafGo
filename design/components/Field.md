# Field

Champ de saisie avec libellé au-dessus et aide en dessous, pour le prix, l'e-mail et le code d'invitation. Les heures ont leur propre champ (`TimeField.md`).

Anatomie : libellé (`label`), champ (`control-height`, `radius-sm`, fond `surface-card`), aide ou erreur (`caption`).

États :

- **Repos** : contour 1 px `border-control`.
- **Focus** : contour 2 px `primary`.
- **Erreur** : contour 2 px `danger`, message d'erreur en `danger` qui remplace l'aide et dit comment corriger.
- **Désactivé** : fond `surface-sunken`, texte `ink-muted`.

Règles :

- Le libellé est toujours visible, jamais remplacé par un placeholder.
- Montants : valeur en style `amount`, chiffres tabulaires, clavier numérique.
- Validation à la sortie du champ, pas à chaque frappe.

Le consommateur fournit : le libellé, la valeur, l'aide, le message d'erreur éventuel et le type de clavier.
