/** « 1 place libre », « 2 places libres »: French takes the singular for 0 and 1. */
const pluralize = (count: number, singular: string, plural: string): string => {
  const noun = count > 1 ? plural : singular;

  return `${count} ${noun}`;
};

/** French strings. A translation library will replace this object once a second language is needed. */
export const FR = {
  today: {
    title: 'Qui roule aujourd’hui ?',
    subtitle: (carCount: number, freeSeatCount: number) =>
      `${pluralize(carCount, 'voiture', 'voitures')} · ${pluralize(freeSeatCount, 'place libre', 'places libres')}`,
    driving: (name: string) => `${name} conduit`,
    meDriving: 'Tu conduis',
    times: (departure: string, comeBack: string) => `Départ ${departure} · retour ${comeBack}`,
    myCar: 'Ta voiture',
    freeSeats: (count: number) => pluralize(count, 'place libre', 'places libres'),
    full: 'Complet',
    join: 'Monter',
    joinLabel: (driver: string) => `Monter dans la voiture de ${driver}`,
    leave: 'Me retirer',
    leaveLabel: (driver: string) => `Me retirer de la voiture de ${driver}`,
    costSplit: (price: string, participantCount: number) => `${price} ÷ ${participantCount} = `,
    costEach: (share: string) => `${share} chacun`,
    costPerPassenger: (share: string) => `${share} par passager`,
    costTrip: (price: string) => `${price} le trajet`,
    formerMember: 'Ancien membre',
    emptyTitle: 'Personne ne roule aujourd’hui',
    emptyText: 'Les trajets proposés par ton groupe pour aujourd’hui apparaîtront ici.',
    tripFull: 'Cette voiture vient de se remplir.',
    tripPast: 'Ce trajet est passé : il ne se modifie plus.',
    alreadyDriving: 'Tu conduis déjà ce jour-là : tu ne peux pas monter dans une autre voiture.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'Ça n’a pas marché. Réessaie dans un instant.',
    drive: 'Je conduis',
    proposed: (dayLabel: string) => `Trajet proposé pour ${dayLabel}.`,
  },
  proposeTrip: {
    title: 'Je conduis',
    close: 'Fermer',
    day: 'Jour',
    group: 'Groupe',
    departure: 'Départ',
    comeBack: 'Retour',
    seats: 'Places passagers',
    fewerSeats: 'Une place de moins',
    moreSeats: 'Une place de plus',
    price: 'Prix de l’aller-retour',
    priceHelp:
      'Partage des frais uniquement : carburant, péage, usure. Pas de bénéfice pour le conducteur.',
    previewTitle: 'Si la voiture est pleine',
    previewSplit: (price: string, participantCount: number) => `${price} ÷ ${participantCount} = `,
    previewEach: (share: string) => `${share} chacun`,
    previewMeToo: ', toi compris',
    previewPerPassenger: (share: string) => `${share} par passager`,
    previewForMe: (share: string) => `, ${share} pour toi`,
    submit: 'Proposer ma voiture',
    timeInvalid: 'Indique une heure au format 08:00.',
    comeBackBeforeDeparture: 'Le retour se fait après le départ, le même jour.',
    priceRequired: 'Indique le prix de l’aller-retour.',
    priceInvalid: 'Indique un montant, par exemple 8 ou 8,50.',
    priceOutOfRange: 'Un trajet coûte de 1 € à 30 €.',
    alreadyDriving: 'Tu conduis déjà ce jour-là.',
    alreadyRiding: 'Tu es passager ce jour-là : retire-toi de cette voiture pour conduire.',
    tripPast: 'Ce jour est passé : choisis aujourd’hui ou un jour à venir.',
    forbidden: 'Tu ne fais plus partie de ce groupe.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'Le trajet n’a pas pu être proposé. Réessaie dans un instant.',
  },
  screenState: {
    errorTitle: 'Chargement impossible pour l’instant',
    errorText: 'Les données n’ont pas pu être récupérées. Tu peux relancer maintenant.',
    offlineTitle: 'Hors connexion',
    offlineText: 'Les données reviendront avec le réseau. Tu peux aussi relancer maintenant.',
    retry: 'Réessayer',
    offlineBanner: (time: string) => `Hors connexion · données de ${time}`,
    cacheBanner: (time: string) => `Données de ${time}`,
  },
  signIn: {
    title: 'Le covoit’ du taf, sans le tableur.',
    subtitle: 'Qui vient, qui conduit, qui doit combien : tout est au même endroit.',
    emailLabel: 'Ton e-mail',
    submit: 'Recevoir mon code de connexion',
    help: 'Pas de mot de passe : on t’envoie un code à 6 chiffres, valable 15 minutes.',
    sentTitle: 'Code envoyé',
    sentText: 'Saisis le code à 6 chiffres reçu par e-mail.',
    codeLabel: 'Code reçu par e-mail',
    verify: 'Me connecter',
    codeInvalid:
      'Ce code ne marche pas. Vérifie-le, ou change d’adresse pour en recevoir un autre.',
    signInFailed: 'La connexion a échoué. Réessaie dans un instant.',
    resend: 'Changer d’adresse',
    emailRequired: 'Indique ton e-mail pour recevoir le lien.',
    emailInvalid: 'Cette adresse ne semble pas complète, par exemple lea@exemple.fr.',
    tooManyRequests: 'Trop de demandes d’affilée : réessaie dans quelques minutes.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'L’envoi a échoué. Réessaie dans un instant.',
  },
  signInCallback: {
    pending: 'Connexion en cours…',
    invalidLinkTitle: 'Ce lien ne marche plus',
    invalidLinkText:
      'Il a expiré, a déjà servi ou a été ouvert sur un autre téléphone. Demande un nouveau lien.',
    offlineTitle: 'Pas de réseau',
    offlineText: 'Vérifie ta connexion puis réessaie : le lien reste valable 15 minutes.',
    retry: 'Réessayer',
    unexpectedTitle: 'Connexion impossible',
    unexpectedText: 'Quelque chose a coincé de notre côté. Demande un nouveau lien.',
    backToSignIn: 'Recevoir un nouveau lien',
  },
  account: {
    signOut: 'Me déconnecter',
  },
  firstName: {
    title: 'Comment t’appelles-tu ?',
    text: 'Tes collègues te verront sous ce prénom dans le groupe et sur les trajets.',
    label: 'Ton prénom',
    submit: 'Continuer',
    required: 'Indique ton prénom.',
    tooLong: (max: number) => `Ton prénom tient en ${max} caractères au plus.`,
    invalid: 'Ce prénom ne passe pas. Vérifie-le puis réessaie.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'L’enregistrement a échoué. Réessaie dans un instant.',
  },
  joinGroup: {
    title: 'Rejoins ton équipage',
    text: 'Entre le code qu’un collègue t’a partagé.',
    codeLabel: 'Code d’invitation',
    found: 'Groupe trouvé',
    members: (firstNames: readonly string[], othersCount: number) => {
      if (othersCount === 0) {
        return firstNames.join(', ');
      }
      const others = othersCount === 1 ? '1 autre' : `${othersCount} autres`;

      return `${firstNames.join(', ')} et ${others}`;
    },
    join: 'Rejoindre le groupe',
    or: 'ou',
    create: 'Créer un nouveau groupe',
    createHelp: 'Tu en deviens l’admin et tu reçois un code à partager sur WhatsApp ou Teams.',
    invalidCode:
      'Ce code ne mène à aucun groupe. Vérifie-le auprès de ton collègue : un code expire au bout de 7 jours.',
    tooManyAttempts: (minutes: number) => `Trop de codes erronés : réessaie dans ${minutes} min.`,
    alreadyMember: 'Tu fais déjà partie de ce groupe.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'La vérification a échoué. Réessaie dans un instant.',
  },
  createGroup: {
    title: 'Crée ton groupe',
    text: 'Donne-lui un nom que tes collègues reconnaîtront.',
    label: 'Nom du groupe',
    submit: 'Créer le groupe',
    back: 'J’ai un code d’invitation',
    required: 'Indique le nom du groupe.',
    tooLong: (max: number) => `Le nom tient en ${max} caractères au plus.`,
    invalid: 'Ce nom ne passe pas. Vérifie-le puis réessaie.',
    limitReached: 'Tu administres déjà 5 groupes, le maximum.',
    offline: 'Pas de réseau : réessaie une fois connecté.',
    unexpected: 'La création a échoué. Réessaie dans un instant.',
  },
  groupCreated: {
    title: 'Ton groupe est prêt',
    text: (name: string) => `Partage ce code pour que tes collègues rejoignent « ${name} ».`,
    codeLabel: 'Code d’invitation',
    expiry: (date: string) => `Valable jusqu’au ${date}.`,
    share: 'Partager le code',
    shareMessage: (name: string, code: string) =>
      `Rejoins « ${name} » sur TafTafGo avec le code ${code}.`,
    next: 'Continuer',
  },
  startup: {
    configErrorTitle: 'Configuration invalide',
    configErrorHint:
      "L'application ne peut pas démarrer : vérifiez le fichier .env (voir .env.example).",
  },
} as const;
