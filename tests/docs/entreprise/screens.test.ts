import { openDemoPage, type DemoPage } from '../../utils/companyDemoPage';

const HIDDEN = 'non affiché';
/** Longer than the pause during which a second answer is ignored. */
const PAUSE_MS = 1000;

const openScreen = (hash: string): DemoPage => {
  const page = openDemoPage();
  page.goTo(hash);

  return page;
};

const listTexts = (page: DemoPage, selector: string) =>
  page.findAll(selector).map(({ textContent }) => textContent);

const listFigures = (page: DemoPage) => listTexts(page, '#month-figures .figure-value');

const listRequestNames = (page: DemoPage) => listTexts(page, '#requests .person-name');

const listMemberNames = (page: DemoPage) => listTexts(page, '#members .person-name');

const listCurrentLinks = (page: DemoPage) =>
  page.findAll('.page-nav [aria-current="page"]').map((link) => link.getAttribute('href'));

const removeFirstMember = (page: DemoPage) => {
  page.click('#members [data-action="remove"]');
  page.click('#confirmation-accept');
};

describe('dashboard', () => {
  it.each([
    ['2026-06', '14', HIDDEN, HIDDEN],
    ['2026-07', '22', '10', '30'],
    ['2026-08', '25', HIDDEN, HIDDEN],
    ['2026-09', '36', '20', '70'],
    ['2026-10', '43', '25', '95'],
    ['2026-11', '48', '30', '125'],
  ])('shows the published figures of %s', (month, registered, active, trips) => {
    const page = openDemoPage();
    page.fill('#month', month, 'change');

    expect(listFigures(page)).toEqual([registered, active, trips]);
  });

  it('offers the closed months only, the last one first', () => {
    const page = openDemoPage();

    expect(page.findAll('#month option').map((option) => option.getAttribute('value'))).toEqual([
      '2026-11',
      '2026-10',
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-06',
    ]);
    expect(listFigures(page)).toEqual(['48', '30', '125']);
  });

  it('draws a hidden month without a bar, and never as zero', () => {
    const page = openDemoPage();
    const columns = page.findAll('.chart-plot').map((plot) => ({
      text: plot.textContent,
      barCount: plot.querySelectorAll('.bar').length,
    }));

    expect(columns).toEqual([
      { text: HIDDEN, barCount: 0 },
      { text: '30', barCount: 1 },
      { text: HIDDEN, barCount: 0 },
      { text: '70', barCount: 1 },
      { text: '95', barCount: 1 },
      { text: '125', barCount: 1 },
    ]);
  });

  it('gives the same figures in the table and in the label of the chart', () => {
    const page = openDemoPage();

    expect(listTexts(page, 'tbody td')).toEqual([HIDDEN, '30', HIDDEN, '70', '95', '125']);
    expect(page.find('.chart').getAttribute('aria-label')).toContain(`Août 2026, ${HIDDEN}`);
  });

  it('describes a hidden figure with the same words every month, not as a rounded one', () => {
    const page = openDemoPage();
    page.fill('#month', '2026-06', 'change');
    const [, juneActiveHint, juneTripsHint] = listTexts(page, '#month-figures .caption');
    page.fill('#month', '2026-08', 'change');
    const [, augustActiveHint, augustTripsHint] = listTexts(page, '#month-figures .caption');
    page.fill('#month', '2026-07', 'change');
    const [, julyActiveHint] = listTexts(page, '#month-figures .caption');

    expect(juneActiveHint).toBe('Ce chiffre n’est pas communiqué');
    expect(juneTripsHint).toBe(juneActiveHint);
    expect(augustActiveHint).toBe(juneActiveHint);
    expect(augustTripsHint).toBe(juneActiveHint);
    expect(julyActiveHint).toMatch(/^Arrondi/);
  });

  it.each(['2026-11', '2026-06'])('defines the two monthly figures under them, for %s', (month) => {
    const page = openDemoPage();
    page.fill('#month', month, 'change');
    const definitions = listTexts(page, '#month-figures .figure-definition');

    expect(definitions).toHaveLength(2);
    expect(definitions[0]).toMatch(/au moins un aller-retour partagé du mois/);
    expect(definitions[1]).toMatch(/une journée/);
    expect(page.getText('#month-figures')).toContain('Allers-retours partagés');
  });

  it('tells everything the company sees about a person', () => {
    const text = openDemoPage().getText('main');

    expect(text).toContain('la façon dont ils ont été admis');
    expect(text).toContain('Le nom et la date des demandes en attente');
  });

  it('says who creates the monthly statement, and that the company gets nothing of it', () => {
    const page = openDemoPage();
    const card = page
      .findAll('.card')
      .find(({ textContent }) => textContent.startsWith('Le relevé mensuel'));

    expect(card?.textContent).toContain('chaque salarié peut créer sur son téléphone');
    expect(card?.textContent).toContain('d’un mois clos, en PDF. Il le remet lui-même');
    expect(card?.textContent).toContain('Votre espace ne reçoit pas ces relevés');
    expect(page.getText('main')).not.toMatch(/À venir|n’existe pas encore/);
  });

  it('keeps the figures of a closed month after an acceptance and two removals', () => {
    const page = openScreen('#salaries');
    page.click('[data-action="accept"]');
    removeFirstMember(page);
    removeFirstMember(page);

    expect(page.getText('#member-count')).toBe('47 personnes inscrites');

    page.goTo('#tableau-de-bord');

    expect(listFigures(page)).toEqual(['48', '30', '125']);
  });
});

describe('requests', () => {
  it('moves an accepted person to the members, and the focus to the next request', () => {
    const page = openScreen('#salaries');
    page.click('[data-action="accept"]');

    expect(listRequestNames(page)).toEqual(['Ismaël Pontclairon', 'Solène Quatreventaux']);
    expect(listMemberNames(page)).toContain('Margot Sentebrise');
    expect(page.document.activeElement.getAttribute('data-person')).toBe('request-2');
  });

  it('erases a refused name from the whole page', () => {
    const page = openScreen('#salaries');

    expect(page.getText('body')).toContain('Sentebrise');

    page.click('[data-action="refuse"]');

    expect(page.getText('body')).not.toContain('Sentebrise');
    expect(page.getText('#status')).toBe('Demande refusée. Le nom est effacé.');
  });

  it.each(['accept', 'refuse'])('answers a single request on a double click (%s)', (action) => {
    const page = openScreen('#salaries');
    page.click(`[data-action="${action}"]`);
    page.waitMs(500);
    page.click(`[data-action="${action}"]`);

    expect(listRequestNames(page)).toEqual(['Ismaël Pontclairon', 'Solène Quatreventaux']);

    page.waitMs(PAUSE_MS);
    page.click(`[data-action="${action}"]`);

    expect(listRequestNames(page)).toEqual(['Solène Quatreventaux']);
  });

  it('moves the focus to the title after the last answer', () => {
    const page = openScreen('#salaries');
    for (let i = 0; i < 3; i += 1) {
      page.click('[data-action="refuse"]');
      page.waitMs(PAUSE_MS);
    }

    expect(page.getText('#requests')).toBe('Aucune demande en attente.');
    expect(page.document.activeElement.id).toBe('requests-title');
  });
});

describe('members', () => {
  it('removes a person after a confirmation, and moves the focus to the next one', () => {
    const page = openScreen('#salaries');
    const [firstName, secondName] = listMemberNames(page);
    page.click('#members [data-action="remove"]');

    expect(page.getText('#confirmation-title')).toBe(`Retirer ${firstName}\u00a0?`);
    expect(listMemberNames(page)).toHaveLength(48);

    page.click('#confirmation-accept');

    expect(listMemberNames(page)).toHaveLength(47);
    expect(page.document.activeElement.textContent).toContain(secondName);
  });

  it('changes nothing when the confirmation is cancelled', () => {
    const page = openScreen('#salaries');
    page.click('#members [data-action="remove"]');
    page.click('#confirmation-cancel');

    expect(listMemberNames(page)).toHaveLength(48);
    expect(page.document.activeElement).toBe(page.find('#members [data-action="remove"]'));
  });

  it('tells an empty list from a search without result', () => {
    const page = openScreen('#salaries');
    page.fill('#member-search', 'zzz', 'input');

    expect(page.getText('#members')).toBe('Aucun nom ne correspond à votre recherche.');

    page.fill('#member-search', '', 'input');
    for (let i = 0; i < 48; i += 1) {
      removeFirstMember(page);
    }

    expect(page.getText('#members')).toBe('Aucune personne inscrite.');
    expect(page.document.activeElement.id).toBe('members-title');
  });

  it.each([
    { confirmAnswer: true, count: 47 },
    { confirmAnswer: false, count: 48 },
  ])(
    'asks through window.confirm() without <dialog> (answer: $confirmAnswer)',
    ({ confirmAnswer, count }) => {
      const page = openDemoPage({ hasDialog: false, confirmAnswer });
      page.goTo('#salaries');
      page.click('#members [data-action="remove"]');

      expect(page.confirmQuestions).toEqual([expect.stringMatching(/^Retirer /)]);
      expect(listMemberNames(page)).toHaveLength(count);
    },
  );
});

describe('invitation', () => {
  it('renews the code everywhere, after a warning about the printed posters', () => {
    const page = openScreen('#invitation');
    const oldCode = page.getText('#company-code');
    page.click('#renew-code');

    expect(page.getText('#confirmation-text')).toContain('affiches déjà imprimées');

    page.click('#confirmation-accept');
    const newCode = page.getText('#company-code');

    expect(newCode).not.toBe(oldCode);
    expect(page.getText('.poster-code')).toBe(newCode);
    expect(page.find('#invitation-link').value).toContain(newCode);
    expect(page.document.activeElement.id).toBe('renew-code');
  });

  it('tells the employees on the poster what the company sees, before what it never sees', () => {
    expect(openScreen('#invitation').getText('.poster-privacy')).toMatch(
      /^L’entreprise voit votre nom, votre date d’inscription .+ Elle ne voit jamais /,
    );
  });
});

describe('settings', () => {
  it('previews a section with a filled and an outlined button', () => {
    const page = openScreen('#reglages');

    expect(listTexts(page, '.preview .preview-section .button-primary')).toEqual(['Bouton plein']);
    expect(listTexts(page, '.preview .preview-section .button-secondary')).toEqual([
      'Bouton à contour',
    ]);
    expect(page.find('.preview').getAttribute('aria-label')).toMatch(
      /section avec un bouton plein, un bouton à contour, un lien et une étiquette/,
    );
  });
});

describe('reload of the tab', () => {
  it('finds the answers and the colour again, and stores no name', () => {
    const storedItems = new Map<string, string>();
    const page = openDemoPage({ storedItems });
    page.goTo('#salaries');
    page.click('[data-action="refuse"]');
    removeFirstMember(page);
    page.goTo('#reglages');
    page.click('input[value="FOREST"]');

    const reloadedPage = openDemoPage({ storedItems });
    reloadedPage.goTo('#salaries');

    expect(reloadedPage.document.documentElement.getAttribute('data-accent')).toBe('FOREST');
    expect(listRequestNames(reloadedPage)).toEqual(['Ismaël Pontclairon', 'Solène Quatreventaux']);
    expect(listMemberNames(reloadedPage)).toHaveLength(47);
    expect([...storedItems.values()].join()).not.toMatch(/Sentebrise|Valclair/);
  });
});

describe('yearly report', () => {
  const listReportValues = (page: DemoPage) => listTexts(page, '#report-sheet .report-value');

  const typeHeadcount = (page: DemoPage, text: string) => page.fill('#headcount', text, 'change');

  it('is one click away from the dashboard', () => {
    const page = openDemoPage();

    expect(page.findAll('main a').map((link) => link.getAttribute('href'))).toContain('#bilan');
    expect(page.findAll('.page-nav a').map((link) => link.getAttribute('href'))).toContain(
      '#bilan',
    );
  });

  it('sums up the closed months, without a share as long as the headcount is unknown', () => {
    const page = openScreen('#bilan');

    expect(listReportValues(page)).toEqual([
      'non calculée',
      '48',
      '21',
      'au moins 320',
      '11\u00a0500\u00a0km',
    ]);
    expect(page.getText('#report-sheet')).toContain('L’effectif de l’entreprise n’est pas indiqué');
    // Beside each figure of the year, how many months it is made of.
    expect(listTexts(page, '#report-sheet .report-figure').slice(2)).toEqual([
      expect.stringContaining('Moyenne de 4 mois affichés sur 6, arrondie vers le bas'),
      expect.stringContaining('Total de 4 mois affichés sur 6'),
      expect.stringContaining('Total de 4 mois affichés sur 6'),
    ]);
  });

  it('names the shown and the hidden months, and says that the year is not over', () => {
    const text = openScreen('#bilan').getText('#report-sheet');

    expect(text).toContain('Mois affichés\u00a0: juillet, septembre, octobre et novembre.');
    expect(text).toContain('Mois non affichés\u00a0: juin et août.');
    expect(text).toContain('Mois clos de juin à novembre 2026. Bilan provisoire');
  });

  it('says on the sheet itself that the figures and the kilometres are fictional', () => {
    const text = openScreen('#bilan').getText('#report-sheet');

    expect(text).toContain('Démonstration\u00a0: données fictives.');
    expect(text).toContain('Ce bilan n’existe pas encore dans TafTafGo.');
    expect(text).toContain(
      'Exemple fictif\u00a0: l’application ne connaît aucune distance aujourd’hui',
    );
  });

  it('gives the employees per car in the note only', () => {
    const page = openScreen('#bilan');

    expect(page.getText('.report-note')).toContain('2,3 en moyenne, conducteur compris');
    expect(page.getText('.report-figures')).not.toContain('2,3');
  });

  it('claims neither a certification, nor avoided emissions', () => {
    expect(openScreen('#bilan').getText('main')).not.toMatch(/certifi|CO₂|CO2|évité|conforme/i);
  });

  it('calculates the share from the typed headcount, and says of how many months', () => {
    const page = openScreen('#bilan');
    typeHeadcount(page, '240');

    expect(listReportValues(page)[0]).toBe('8\u00a0%');
    expect(page.getText('#report-sheet')).toContain(
      '21 covoitureurs actifs sur 240 salariés, moyenne de 4 mois affichés sur 6',
    );
    expect(page.getText('#status')).toContain('8\u00a0%');
    expect(page.getText('#headcount-error')).toBe('');
  });

  it.each([
    ['47', /inférieur au nombre de salariés inscrits fin novembre 2026\u00a0: 48\./],
    ['beaucoup', /nombre entier/],
    ['1000001', /dépasser 1\u00a0000\u00a0000/],
  ])('refuses the headcount %s, with the reason under the field', (text, reason) => {
    const page = openScreen('#bilan');
    typeHeadcount(page, text);

    expect(page.getText('#headcount-error')).toMatch(reason);
    expect(page.find('#headcount').value).toBe(text);
    expect(listReportValues(page)[0]).toBe('non calculée');
  });

  it('drops the share of a former headcount once the field is wrong or empty', () => {
    const page = openScreen('#bilan');
    typeHeadcount(page, '240');
    typeHeadcount(page, '12');

    expect(listReportValues(page)[0]).toBe('non calculée');

    typeHeadcount(page, '240');
    typeHeadcount(page, '');

    expect(listReportValues(page)[0]).toBe('non calculée');
    expect(page.getText('#headcount-error')).toBe('');
  });

  it('prints the sheet with the headcount typed just before the press', () => {
    const page = openScreen('#bilan');
    const root = page.document.documentElement;
    root.dispatch('pointerdown');
    typeHeadcount(page, '240');

    expect(listReportValues(page)[0]).toBe('non calculée');

    page.click('#print-report');

    expect(page.printedTexts).toHaveLength(1);
    expect(page.printedTexts[0]).toContain('21 covoitureurs actifs sur 240 salariés');
  });

  it('prints it as well from the browser, while the field still has the focus', () => {
    const page = openScreen('#bilan');
    page.find('#headcount').value = '240';
    page.printFromBrowser();

    expect(page.printedTexts).toHaveLength(1);
    expect(page.printedTexts[0]).toContain('21 covoitureurs actifs sur 240 salariés');

    page.find('#headcount').value = '12';
    page.printFromBrowser();

    expect(page.printedTexts[1]).toContain('non calculée');
    expect(page.getText('#headcount-error')).toMatch(/inférieur/);
  });

  it('prints the other screens from the browser as they are', () => {
    const page = openScreen('#invitation');
    const text = page.getText('main');
    page.printFromBrowser();

    expect(page.printedTexts).toEqual([text]);
  });

  it('keeps the headcount after a reload, and forgets it on reset', () => {
    const storedItems = new Map<string, string>();
    const page = openDemoPage({ storedItems });
    page.goTo('#bilan');
    typeHeadcount(page, '240');

    const reloadedPage = openDemoPage({ storedItems });
    reloadedPage.goTo('#bilan');

    expect(reloadedPage.find('#headcount').value).toBe('240');
    expect(listReportValues(reloadedPage)[0]).toBe('8\u00a0%');

    reloadedPage.click('#reset-demo');
    reloadedPage.goTo('#bilan');

    expect(reloadedPage.find('#headcount').value).toBe('');
    expect(listReportValues(reloadedPage)[0]).toBe('non calculée');
  });
});

describe('navigation and reset', () => {
  it.each([
    ['#bilan', 'Bilan annuel'],
    ['#salaries', 'Salariés'],
    ['#invitation', 'Invitation'],
    ['#reglages', 'Réglages'],
  ])('opens %s with a single title, which takes the focus', (hash, title) => {
    const page = openScreen(hash);

    expect(listTexts(page, 'h1')).toEqual([title]);
    expect(page.document.activeElement.id).toBe('screen-title');
    expect(listCurrentLinks(page)).toEqual([hash]);
  });

  it.each(['#unknown', '#constructor', '#__proto__'])('shows the dashboard for %s', (hash) => {
    const page = openScreen('#salaries');
    page.goTo(hash);

    expect(listTexts(page, 'h1')).toEqual(['Tableau de bord']);
    expect(listCurrentLinks(page)).toEqual(['#tableau-de-bord']);
  });

  it('comes back to the first state', () => {
    const page = openScreen('#reglages');
    page.click('input[value="FOREST"]');

    expect(page.document.documentElement.getAttribute('data-accent')).toBe('FOREST');

    page.goTo('#salaries');
    page.click('[data-action="refuse"]');
    removeFirstMember(page);
    page.click('#reset-demo');

    expect(page.document.documentElement.getAttribute('data-accent')).toBe('INDIGO');
    expect(listRequestNames(page)).toHaveLength(3);
    expect(listMemberNames(page)).toHaveLength(48);
  });
});
