/** French strings. A translation library will replace this object once a second language is needed. */
export const FR = {
  home: {
    title: 'TafTafGo',
    subtitle: 'Covoiturage entre collègues',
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
  startup: {
    configErrorTitle: 'Configuration invalide',
    configErrorHint:
      "L'application ne peut pas démarrer : vérifiez le fichier .env (voir .env.example).",
  },
} as const;
