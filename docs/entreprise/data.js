/**
 * Fictional data of the company space demo. Every person, code, link and address is invented;
 * links and domains end in .example, which is reserved and never leads anywhere.
 */
(() => {
  'use strict';

  const demo = (globalThis.CompanyDemo ??= {});

  /**
   * What a server would know about each closed month. In the real space these counts never leave
   * the server: the page only receives what toPublishedMonth (logic.js) lets through.
   */
  const closedMonths = [
    { month: '2026-06', registered: 14, active: 9, trips: 12, groupCount: 2 },
    { month: '2026-07', registered: 22, active: 11, trips: 34, groupCount: 4 },
    { month: '2026-08', registered: 25, active: 12, trips: 17, groupCount: 2 },
    { month: '2026-09', registered: 36, active: 21, trips: 71, groupCount: 6 },
    { month: '2026-10', registered: 43, active: 27, trips: 98, groupCount: 8 },
    { month: '2026-11', registered: 48, active: 31, trips: 126, groupCount: 9 },
  ];

  /**
   * What a server would know about each group, over the closed months whose figures are shown: the
   * round trips add up to those of these months. It never leaves the server either: the page only
   * receives the totals that buildYearReport (logic.js) lets through. The distances are only an
   * example: the app asks for none. `null` stands for a group that gave no distance.
   */
  const yearGroups = [
    { trips: 62, participants: 150, oneWayKm: 18 },
    { trips: 55, participants: 132, oneWayKm: 24 },
    { trips: 48, participants: 110, oneWayKm: 12 },
    { trips: 41, participants: 95, oneWayKm: 31 },
    { trips: 36, participants: 78, oneWayKm: 9 },
    { trips: 30, participants: 66, oneWayKm: 16 },
    { trips: 24, participants: 55, oneWayKm: 22 },
    { trips: 19, participants: 42, oneWayKm: 14 },
    { trips: 14, participants: 29, oneWayKm: null },
  ];

  /** How a person was admitted. It never says whether that person shares trips. */
  const Admission = { DOMAIN: 'DOMAIN', REQUEST: 'REQUEST' };

  /** Name, joining date, admission. */
  const memberRows = [
    ['Aline Valclair', '2026-06-02', Admission.DOMAIN],
    ['Bastien Hautepierre', '2026-06-02', Admission.DOMAIN],
    ['Camille Vertfeuillage', '2026-06-03', Admission.DOMAIN],
    ['Damien Longuerive', '2026-06-03', Admission.REQUEST],
    ['Élodie Chantebrise', '2026-06-04', Admission.DOMAIN],
    ['Fabrice Montrivage', '2026-06-08', Admission.DOMAIN],
    ['Gaëlle Pontverdoyant', '2026-06-08', Admission.DOMAIN],
    ['Hugo Clairbosquet', '2026-06-10', Admission.REQUEST],
    ['Inès Noirétang', '2026-06-11', Admission.DOMAIN],
    ['Jérôme Boisfleuri', '2026-06-15', Admission.DOMAIN],
    ['Karima Douceval', '2026-06-16', Admission.DOMAIN],
    ['Laurent Petitprémont', '2026-06-18', Admission.DOMAIN],
    ['Maëlle Sautemare', '2026-06-23', Admission.REQUEST],
    ['Nathan Rocheclairon', '2026-06-26', Admission.DOMAIN],
    ['Océane Bellesource', '2026-07-01', Admission.DOMAIN],
    ['Pascal Grandsentier', '2026-07-02', Admission.DOMAIN],
    ['Quentin Ventdoucet', '2026-07-06', Admission.DOMAIN],
    ['Rachida Fontjolie', '2026-07-07', Admission.REQUEST],
    ['Samuel Plainchampêtre', '2026-07-09', Admission.DOMAIN],
    ['Tiphaine Ruisselune', '2026-07-15', Admission.DOMAIN],
    ['Ulysse Morneplaine', '2026-07-21', Admission.DOMAIN],
    ['Valérie Champluie', '2026-07-28', Admission.DOMAIN],
    ['William Tournelac', '2026-08-03', Admission.DOMAIN],
    ['Yasmine Coteblanche', '2026-08-24', Admission.REQUEST],
    ['Zoé Merlevent', '2026-08-31', Admission.DOMAIN],
    ['Adrien Feuillombre', '2026-09-01', Admission.DOMAIN],
    ['Béatrice Hautecimaise', '2026-09-02', Admission.DOMAIN],
    ['Cyril Passerive', '2026-09-03', Admission.DOMAIN],
    ['Delphine Brumeval', '2026-09-07', Admission.DOMAIN],
    ['Étienne Pierrelune', '2026-09-08', Admission.REQUEST],
    ['Farid Valombreuil', '2026-09-10', Admission.DOMAIN],
    ['Géraldine Boisclairet', '2026-09-14', Admission.DOMAIN],
    ['Hervé Cheminvert', '2026-09-16', Admission.DOMAIN],
    ['Isabelle Prémouillé', '2026-09-21', Admission.REQUEST],
    ['Jonas Rivefraîche', '2026-09-24', Admission.DOMAIN],
    ['Khadija Clairepente', '2026-09-29', Admission.DOMAIN],
    ['Lucas Ombrevallon', '2026-10-01', Admission.DOMAIN],
    ['Mélanie Trèflerive', '2026-10-05', Admission.DOMAIN],
    ['Nicolas Grisemare', '2026-10-08', Admission.REQUEST],
    ['Odile Sourcebelle', '2026-10-12', Admission.DOMAIN],
    ['Pierre-Yves Combeclaire', '2026-10-15', Admission.DOMAIN],
    ['Romane Hautefougère', '2026-10-20', Admission.DOMAIN],
    ['Sofiane Largevent', '2026-10-27', Admission.REQUEST],
    ['Thierry Mousseval', '2026-11-03', Admission.DOMAIN],
    ['Ursule Belhorizon', '2026-11-05', Admission.DOMAIN],
    ['Victor Sablerive', '2026-11-10', Admission.DOMAIN],
    ['Wendy Courtebise', '2026-11-17', Admission.REQUEST],
    ['Xavier Lunepré', '2026-11-24', Admission.DOMAIN],
  ];

  const members = memberRows.map(([name, joinedOn, admission], i) => ({
    id: `member-${i + 1}`,
    name,
    joinedOn,
    admission,
  }));

  const requests = [
    { id: 'request-1', name: 'Margot Sentebrise', requestedOn: '2026-12-09' },
    { id: 'request-2', name: 'Ismaël Pontclairon', requestedOn: '2026-12-10' },
    { id: 'request-3', name: 'Solène Quatreventaux', requestedOn: '2026-12-11' },
  ];

  /**
   * The ready-made accents. Their colours are in style.css, for both themes. `lightPrimary` repeats
   * one of them (compared by a test): the colours of the charter start from it.
   */
  const accents = [
    { id: 'INDIGO', name: 'Indigo', lightPrimary: '#3b37d6' },
    { id: 'FOREST', name: 'Vert sapin', lightPrimary: '#1e6b52' },
    { id: 'OCEAN', name: 'Bleu océan', lightPrimary: '#1f5fa8' },
    { id: 'BURGUNDY', name: 'Bordeaux', lightPrimary: '#9b2c4a' },
  ];

  /** The accent whose colours the company enters. They are in the state, and applied by app.js. */
  const brandAccent = { id: 'CUSTOM', name: 'Couleurs de votre charte' };

  demo.data = {
    companyName: 'Société Exemple',
    /** The demo is set on this day, so that it reads the same whenever it is opened. */
    today: '2026-12-14',
    invitationBaseUrl: 'https://taftafgo.example/rejoindre/',
    codePrefix: 'EXEMPLE',
    domains: ['societe-exemple.example', 'exemple-energie.example'],
    Admission,
    accents,
    brandAccent,
    closedMonths,
    members,
    requests,
    yearGroups,
  };
})();
