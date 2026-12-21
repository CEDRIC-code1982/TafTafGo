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
  startup: {
    configErrorTitle: 'Configuration invalide',
    configErrorHint:
      "L'application ne peut pas démarrer : vérifiez le fichier .env (voir .env.example).",
  },
} as const;
