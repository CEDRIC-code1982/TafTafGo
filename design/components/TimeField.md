# TimeField

Champ d'heure : même aspect que `Field`, mais un appui ouvre le sélecteur du téléphone au lieu du clavier.

Anatomie : libellé (`label`), champ (`control-height`, `radius-sm`, fond `surface-card`), erreur éventuelle (`caption`).

Sélecteur :

- **Android** : l'horloge du système, sur 24 heures, dans sa propre boîte de dialogue.
- **iPhone** : la roulette du système, sur 24 heures, dans une feuille en bas de l'écran (fond `surface-card`, coins hauts `radius-lg`) avec le libellé du champ en titre.

États :

- **Repos** : contour 1 px `border-control`.
- **Appuyé ou feuille ouverte** : contour 2 px `primary`.
- **Erreur** : contour 2 px `danger`, message d'erreur en `danger` sous le champ.
- **Désactivé** : fond `surface-sunken`, texte `ink-muted`, aucun sélecteur ne s'ouvre.

Règles :

- Valeur en style `amount`, chiffres tabulaires, toujours au format 08:05.
- L'heure ne change qu'avec « OK ». « Annuler », un appui hors de la feuille ou le retour d'Android gardent l'heure d'avant.
- Sur iPhone, « OK » prend la dernière heure sur laquelle la roulette s'est arrêtée : il faut la laisser s'immobiliser.
- Toutes les minutes sont proposées, sans pas de 5 : une heure déjà enregistrée reste modifiable telle quelle.

Le consommateur fournit : le libellé, la valeur et le message d'erreur éventuel.
