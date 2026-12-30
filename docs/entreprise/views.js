/**
 * Builds the screens of the company space demo. A view receives data and callbacks and returns
 * nodes; every text goes through text nodes, never through HTML markup.
 */
(() => {
  'use strict';

  const demo = (globalThis.CompanyDemo ??= {});
  const { colours, data, logic } = demo;

  const build = (tag, attributes = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      node.setAttribute(name, value);
    }
    node.append(...children);

    return node;
  };

  /** `context` completes the name for screen readers: "Retirer" is read "Retirer Aline Valclair". */
  const buildButton = ({ label, context, className, onClick, ...attributes }) => {
    const children = context
      ? [label, build('span', { class: 'visually-hidden' }, [` ${context}`])]
      : [label];
    const button = build('button', { type: 'button', class: className, ...attributes }, children);
    button.addEventListener('click', () => onClick(button));

    return button;
  };

  const buildScreenHeader = (title, lead) =>
    build('div', { class: 'screen-header' }, [
      build('h1', { id: 'screen-title', tabindex: '-1' }, [title]),
      build('p', { class: 'lead' }, [lead]),
    ]);

  const buildCard = (title, children, attributes = {}) =>
    build('section', { class: 'card', ...attributes }, [build('h2', {}, [title]), ...children]);

  const buildList = (texts) =>
    build(
      'ul',
      { class: 'plain-list' },
      texts.map((text) => build('li', {}, [text])),
    );

  // Logo

  /** The place of the logo, filled by fillLogoPlate. `alt` stays empty beside the company name. */
  const buildLogoPlate = (className, alt = '') =>
    build('span', { class: `logo-plate ${className}`, 'data-logo-alt': alt });

  const fillLogoPlate = (plate, logo) => {
    plate.hidden = logo === null;
    plate.replaceChildren(
      ...(logo === null
        ? []
        : [build('img', { src: logo, alt: plate.getAttribute('data-logo-alt') })]),
    );
  };

  // Dashboard

  const HIDDEN_FIGURE_HINT = 'Ce chiffre n’est pas communiqué';

  /**
   * Under a hidden figure, the same sentence whatever the month: a hint on rounding would be wrong.
   * What is counted does not depend on the month: the definition stays.
   */
  const buildFigure = ({ label, value, hint, definition }) =>
    build('div', { class: 'figure' }, [
      build('dt', {}, [label]),
      build('dd', { class: value === null ? 'figure-value figure-hidden' : 'figure-value' }, [
        logic.formatFigure(value),
      ]),
      build('dd', { class: 'caption' }, [value === null ? HIDDEN_FIGURE_HINT : hint]),
      ...(definition ? [build('dd', { class: 'figure-definition' }, [definition])] : []),
    ]);

  const buildMonthFigures = ({ registered, active, trips }) =>
    build('dl', { class: 'figures' }, [
      buildFigure({
        label: 'Salariés inscrits',
        value: registered,
        hint: 'Nombre exact, à la fin du mois',
      }),
      buildFigure({
        label: 'Covoitureurs actifs',
        value: active,
        hint: 'Arrondi vers le bas, de 5 en 5',
        definition: 'Inscrits présents dans au moins un aller-retour partagé du mois',
      }),
      buildFigure({
        label: 'Allers-retours partagés',
        value: trips,
        hint: 'Arrondi vers le bas, de 5 en 5',
        definition: 'Une voiture, une journée, avec au moins un passager',
      }),
    ]);

  const buildMonthPicker = (months, selectedMonth, onMonthChange) => {
    const select = build(
      'select',
      { id: 'month', class: 'field' },
      [...months].reverse().map(({ month }) => {
        const option = build('option', { value: month }, [logic.formatMonth(month)]);
        option.selected = month === selectedMonth;

        return option;
      }),
    );
    select.addEventListener('change', () => onMonthChange(select.value));

    return build('div', { class: 'month-picker' }, [
      build('label', { for: 'month' }, ['Mois clos']),
      select,
    ]);
  };

  const buildColumn = ({ month, trips }, maxTrips) => {
    const value = build('span', { class: trips === null ? 'bar-hidden' : 'bar-value' }, [
      logic.formatFigure(trips),
    ]);
    const marks = [value];
    if (trips !== null) {
      const bar = build('span', { class: 'bar' });
      bar.style.setProperty('--share', String(trips / maxTrips));
      marks.push(bar);
    }

    return build('div', { class: 'chart-column' }, [
      build('div', { class: 'chart-plot' }, marks),
      build('span', { class: 'chart-label' }, [logic.formatShortMonth(month)]),
    ]);
  };

  /** A month without a figure keeps its column, with "non affiché" in it and no bar at all. */
  const buildTripsChart = (months) => {
    const maxTrips = Math.max(1, ...months.map(({ trips }) => trips ?? 0));
    const description = months
      .map(({ month, trips }) => `${logic.formatMonth(month)}, ${logic.formatFigure(trips)}`)
      .join('\u00a0; ');

    return build(
      'div',
      {
        class: 'chart',
        role: 'img',
        'aria-label': `Allers-retours partagés par mois clos\u00a0: ${description}.`,
      },
      months.map((m) => buildColumn(m, maxTrips)),
    );
  };

  const buildTripsTable = (months) =>
    build('details', {}, [
      build('summary', {}, ['Voir les mêmes chiffres en tableau']),
      build('table', {}, [
        build('caption', { class: 'visually-hidden' }, ['Allers-retours partagés par mois clos']),
        build('thead', {}, [
          build('tr', {}, [
            build('th', { scope: 'col' }, ['Mois']),
            build('th', { scope: 'col', class: 'number' }, ['Allers-retours partagés']),
          ]),
        ]),
        build(
          'tbody',
          {},
          months.map(({ month, trips }) =>
            build('tr', {}, [
              build('th', { scope: 'row' }, [logic.formatMonth(month)]),
              build('td', { class: 'number' }, [logic.formatFigure(trips)]),
            ]),
          ),
        ),
      ]),
    ]);

  const describeRequestCount = (count) => {
    if (count === 0) {
      return 'Aucune demande en attente.';
    }

    return count === 1
      ? '1 demande attend votre réponse.'
      : `${count} demandes attendent votre réponse.`;
  };

  const buildDashboard = ({ months, selectedMonth, requestCount, onMonthChange }) => [
    buildScreenHeader(
      'Tableau de bord',
      `Le covoiturage chez ${data.companyName}, une fois le mois terminé. Les covoitureurs actifs et les allers-retours partagés sont des chiffres arrondis et regroupés.`,
    ),
    buildMonthPicker(months, selectedMonth, onMonthChange),
    build('div', { id: 'month-figures' }, [
      buildMonthFigures(months.find(({ month }) => month === selectedMonth)),
    ]),
    build('p', { class: 'caption' }, [
      `La démonstration se passe le ${logic.formatDate(data.today)}\u00a0: décembre n’est pas encore clos. Les chiffres d’un mois clos ne changent plus.`,
    ]),
    build('div', { class: 'columns' }, [
      build('div', { class: 'column-main' }, [
        buildCard('Allers-retours partagés par mois', [
          build('p', { class: 'caption' }, [
            '«\u00a0non affiché\u00a0» veut dire que le chiffre n’est pas communiqué, qu’il soit petit ou grand.',
          ]),
          buildTripsChart(months),
          buildTripsTable(months),
        ]),
        build('div', { class: 'pair' }, [
          buildCard('Ce que vous voyez', [
            buildList([
              'Le nom des salariés inscrits, leur date d’inscription et la façon dont ils ont été admis',
              'Le nom et la date des demandes en attente',
              'Le nombre d’inscrits, de covoitureurs actifs et d’allers-retours partagés, par mois clos',
              'Un bilan annuel, tiré de ces chiffres, avec un exemple fictif de kilomètres parcourus',
            ]),
          ]),
          buildCard('Ce que vous ne voyez jamais', [
            buildList([
              'Qui voyage avec qui',
              'Les horaires',
              'Les montants que les collègues se doivent',
            ]),
          ]),
        ]),
      ]),
      build('div', { class: 'column-side' }, [
        buildCard('Demandes en attente', [
          build('p', {}, [describeRequestCount(requestCount)]),
          build('a', { class: 'button button-primary', href: '#salaries' }, [
            requestCount === 0 ? 'Voir les salariés' : 'Voir les demandes',
          ]),
        ]),
        buildCard('Bilan annuel', [
          build('p', {}, ['L’année sur une page, à imprimer pour votre démarche RSE.']),
          build('a', { class: 'button button-secondary', href: '#bilan' }, ['Voir le bilan']),
        ]),
        buildCard('Le relevé mensuel', [
          build('p', {}, [
            'Dans l’application, chaque salarié peut créer sur son téléphone le relevé d’un mois clos, en PDF. Il le remet lui-même, s’il le souhaite.',
          ]),
          build('p', {}, ['Votre espace ne reçoit pas ces relevés et n’en montre rien.']),
        ]),
      ]),
    ]),
  ];

  // Yearly report

  /** "4 mois affichés sur 6": said beside each figure that leaves the hidden months out. */
  const describeShownMonths = ({ shownMonths, hiddenMonths }) => {
    const shown =
      shownMonths.length === 1 ? '1 mois affiché' : `${shownMonths.length} mois affichés`;

    return `${shown} sur ${shownMonths.length + hiddenMonths.length}`;
  };

  const describeMonthList = ({ shownMonths, hiddenMonths }) => {
    const shown = `Mois affichés\u00a0: ${logic.formatMonthNames(shownMonths) || 'aucun'}.`;

    return hiddenMonths.length === 0
      ? shown
      : `${shown} Mois non affichés\u00a0: ${logic.formatMonthNames(hiddenMonths)}.`;
  };

  const describeShare = (report) => {
    if (report.headcount === null) {
      return 'L’effectif de l’entreprise n’est pas indiqué';
    }

    return report.share === null
      ? HIDDEN_FIGURE_HINT
      : `${logic.formatFigure(report.averageActive)} covoitureurs actifs sur ${logic.formatFigure(report.headcount)} salariés, moyenne de ${describeShownMonths(report)}`;
  };

  const buildReportFigure = (label, value, detail) =>
    build('div', { class: 'report-figure' }, [
      build('dt', {}, [label]),
      build('dd', { class: 'report-value' }, [value]),
      build('dd', {}, [detail]),
    ]);

  const FICTIONAL_DISTANCES =
    'Exemple fictif\u00a0: l’application ne connaît aucune distance aujourd’hui';

  const buildReportFigures = (report) => {
    const { averageActive, kilometres, registered, trips } = report;

    return build('dl', { class: 'report-figures' }, [
      buildReportFigure(
        'Part des salariés qui covoiturent avec TafTafGo',
        logic.formatShare(report),
        describeShare(report),
      ),
      buildReportFigure(
        'Salariés inscrits',
        logic.formatFigure(registered),
        `Nombre exact, fin ${logic.formatMonth(report.lastMonth).toLowerCase()}`,
      ),
      buildReportFigure(
        'Covoitureurs actifs par mois',
        logic.formatFigure(averageActive),
        averageActive === null
          ? HIDDEN_FIGURE_HINT
          : `Moyenne de ${describeShownMonths(report)}, arrondie vers le bas`,
      ),
      buildReportFigure(
        'Allers-retours partagés',
        trips === null ? logic.formatFigure(null) : `au moins ${logic.formatFigure(trips)}`,
        trips === null ? HIDDEN_FIGURE_HINT : `Total de ${describeShownMonths(report)}`,
      ),
      buildReportFigure(
        'Kilomètres parcourus par les voitures partagées',
        kilometres === null
          ? logic.formatFigure(null)
          : `${logic.formatFigure(kilometres)}\u00a0km`,
        kilometres === null
          ? FICTIONAL_DISTANCES
          : `Total de ${describeShownMonths(report)}. ${FICTIONAL_DISTANCES}`,
      ),
    ]);
  };

  const buildReportNote = ({ occupancy }) =>
    build('div', { class: 'report-note' }, [
      build('h3', {}, ['Comment ces chiffres sont calculés']),
      buildList([
        'Covoitureur actif\u00a0: inscrit présent dans au moins un aller-retour partagé du mois, au volant ou comme passager.',
        'Aller-retour partagé\u00a0: une voiture, une journée, avec au moins un passager. Il compte une fois, quel que soit le nombre de passagers. La personne qui conduit le déclare et le valide\u00a0; un trajet jamais validé n’est pas compté. Validé après la clôture de son mois, il compte dans un mois suivant.',
        'Chaque mois, ces deux chiffres sont arrondis vers le bas, de 5 en 5. Un mois non affiché n’entre dans aucun total ni aucune moyenne\u00a0: le bilan ne décrit donc pas toute l’année.',
        'Part des salariés\u00a0: elle est calculée avec l’effectif indiqué par l’entreprise, puis arrondie vers le bas. Les collègues qui covoiturent sans l’application n’y sont pas.',
        'Kilomètres (exemple fictif)\u00a0: l’application ne demande aucune distance aujourd’hui. Si elle la connaissait, le calcul serait le suivant\u00a0: deux fois la distance d’un aller, pour chaque aller-retour des mois affichés dont la distance est connue. Le total ne serait affiché que si plus de 80\u00a0% des distances étaient connues, et il serait arrondi vers le bas, de 500 en 500. Ce serait une estimation des kilomètres des voitures, pas de ceux des personnes.',
        `Salariés par voiture partagée\u00a0: ${logic.formatOccupancy(occupancy)}${occupancy === null ? '' : ' en moyenne'}, conducteur compris. Ce nombre est toujours d’au moins 2, par définition.`,
        'Ce bilan complète votre enquête sur les déplacements domicile-travail. Il ne la remplace pas.',
      ]),
    ]);

  const buildReportSheet = (report) => {
    const year = report.lastMonth.slice(0, 4);
    const period = `de ${logic.formatMonthNames([report.firstMonth])} à ${logic.formatMonthNames([report.lastMonth])} ${year}`;

    return build('section', { class: 'report', 'aria-labelledby': 'report-title' }, [
      build('div', { class: 'report-header' }, [
        buildLogoPlate('report-logo'),
        build('p', { class: 'report-company' }, [data.companyName]),
      ]),
      build('h2', { id: 'report-title' }, [`Bilan annuel du covoiturage ${year}`]),
      build('p', {}, [
        build('strong', {}, [
          'Démonstration\u00a0: données fictives. Ce bilan n’existe pas encore dans TafTafGo.',
        ]),
        ` Mois clos ${period}. Bilan provisoire\u00a0: décembre n’est pas encore clos.`,
      ]),
      buildReportFigures(report),
      build('p', {}, [describeMonthList(report)]),
      buildReportNote(report),
      build('p', { class: 'report-date' }, [
        `Calculé le ${logic.formatDate(data.today)}. Les chiffres d’un mois clos ne changent plus.`,
      ]),
    ]);
  };

  /** The sheet is drawn again in its place, so that the field keeps the focus and its text. */
  const buildReport = ({ report, onHeadcountChange, onPrint }) => {
    const headcountField = build('input', {
      id: 'headcount',
      class: 'field',
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
      value: report.headcount === null ? '' : String(report.headcount),
      'aria-describedby': 'headcount-help headcount-error',
    });
    headcountField.addEventListener('change', () => onHeadcountChange(headcountField.value));

    return [
      buildScreenHeader(
        'Bilan annuel',
        'Les chiffres de l’année sur une page, à imprimer pour votre démarche RSE.',
      ),
      build('div', { class: 'pair' }, [
        buildCard('Effectif de l’entreprise', [
          build('div', { class: 'field-group' }, [
            build('label', { for: 'headcount' }, ['Nombre de salariés de l’entreprise']),
            headcountField,
            build('p', { id: 'headcount-error', class: 'field-error' }),
          ]),
          build('p', { id: 'headcount-help', class: 'caption' }, [
            'Facultatif. Il sert seulement à calculer la part des salariés qui covoiturent. Il reste dans cet onglet de votre navigateur.',
          ]),
        ]),
        buildCard('Impression', [
          build('p', {}, ['Seule la feuille ci-dessous est imprimée, au format A4.']),
          build('div', { class: 'actions' }, [
            buildButton({
              label: 'Imprimer le bilan',
              className: 'button button-primary',
              id: 'print-report',
              onClick: onPrint,
            }),
          ]),
        ]),
      ]),
      build('div', { id: 'report-sheet' }, [buildReportSheet(report)]),
    ];
  };

  // Employees

  const buildPersonRow = ({ id, name, details, actions }) =>
    build('li', { class: 'person', 'data-person': id, tabindex: '-1' }, [
      build('div', { class: 'person-text' }, [
        build('p', { class: 'person-name' }, [name]),
        ...details.map((detail) => build('p', { class: 'caption' }, [detail])),
      ]),
      build('div', { class: 'person-actions' }, actions),
    ]);

  const buildRequestList = (requests, { onAccept, onRefuse }) =>
    requests.length === 0
      ? build('p', {}, ['Aucune demande en attente.'])
      : build(
          'ul',
          { class: 'people' },
          requests.map(({ id, name, requestedOn }) =>
            buildPersonRow({
              id,
              name,
              details: [`Demande du ${logic.formatDate(requestedOn)}`],
              actions: [
                buildButton({
                  label: 'Accepter',
                  context: name,
                  className: 'button button-secondary',
                  'data-action': 'accept',
                  onClick: () => onAccept(id),
                }),
                buildButton({
                  label: 'Refuser',
                  context: name,
                  className: 'button button-danger',
                  'data-action': 'refuse',
                  onClick: () => onRefuse(id),
                }),
              ],
            }),
          ),
        );

  const describeAdmission = (admission) =>
    admission === data.Admission.DOMAIN ? 'Adresse vérifiée' : 'Demande acceptée';

  const describeMemberCount = (shownCount, totalCount) => {
    const noun = totalCount > 1 ? 'personnes inscrites' : 'personne inscrite';

    return shownCount === totalCount
      ? `${totalCount} ${noun}`
      : `${shownCount} sur ${totalCount} ${noun}`;
  };

  const buildMemberList = (members, totalCount, onRemove) =>
    members.length === 0
      ? build('p', {}, [
          totalCount === 0
            ? 'Aucune personne inscrite.'
            : 'Aucun nom ne correspond à votre recherche.',
        ])
      : build(
          'ul',
          { class: 'people' },
          members.map(({ id, name, joinedOn, admission }) =>
            buildPersonRow({
              id,
              name,
              details: [
                `Inscription le ${logic.formatDate(joinedOn)}`,
                describeAdmission(admission),
              ],
              actions: [
                buildButton({
                  label: 'Retirer',
                  context: name,
                  className: 'button button-danger',
                  'data-action': 'remove',
                  onClick: (button) => onRemove(id, button),
                }),
              ],
            }),
          ),
        );

  const buildSearch = (onSearch) => {
    const input = build('input', {
      id: 'member-search',
      class: 'field',
      type: 'search',
      autocomplete: 'off',
    });
    input.addEventListener('input', () => onSearch(input.value));

    return build('div', { class: 'field-group', role: 'search' }, [
      build('label', { for: 'member-search' }, ['Rechercher un nom']),
      input,
    ]);
  };

  /** The two lists are filled by app.js, which refreshes them without touching the search field. */
  const buildEmployees = ({ onSearch }) => [
    buildScreenHeader(
      'Salariés',
      'Acceptez les demandes et tenez la liste des personnes inscrites à jour.',
    ),
    build('section', { class: 'card' }, [
      build('h2', { id: 'requests-title', tabindex: '-1' }, ['Demandes en attente']),
      build('p', { class: 'caption' }, [
        'Vous ne recevez que le nom et la date de la demande. Refuser efface le nom tout de suite.',
      ]),
      build('div', { id: 'requests' }),
    ]),
    build('section', { class: 'card' }, [
      build('h2', { id: 'members-title', tabindex: '-1' }, ['Salariés inscrits aujourd’hui']),
      build('p', { id: 'member-count', class: 'member-count' }),
      build('p', { class: 'caption' }, [
        'Ajouter ou retirer quelqu’un ne change jamais les chiffres d’un mois clos. L’état indique seulement comment la personne a été admise.',
      ]),
      buildSearch(onSearch),
      build('div', { id: 'members' }),
    ]),
  ];

  // Invitation

  const buildPoster = (code, link) =>
    build('div', { class: 'poster', role: 'group', 'aria-label': 'Aperçu de l’affiche' }, [
      build('div', { class: 'poster-content' }, [
        build('div', { class: 'poster-header' }, [
          buildLogoPlate('poster-logo'),
          build('p', { class: 'poster-company' }, [data.companyName]),
        ]),
        build('p', { class: 'poster-title' }, ['Covoiturer entre collègues, avec TafTafGo']),
        build('ol', { class: 'poster-steps' }, [
          build('li', {}, ['Installer l’application TafTafGo']),
          build('li', {}, ['Saisir le code de l’entreprise']),
          build('li', {}, ['Proposer un trajet, ou réserver une place']),
        ]),
        build('div', { class: 'poster-access' }, [
          build('div', { class: 'poster-qr' }, [
            build('img', { src: 'qr-exemple.svg', alt: '', width: '120', height: '120' }),
            build('p', {}, ['Dessin d’exemple\u00a0: il ne mène nulle part']),
          ]),
          build('div', { class: 'poster-code-block' }, [
            build('p', {}, ['Code de l’entreprise']),
            build('p', { class: 'poster-code' }, [code]),
            build('p', { class: 'poster-link' }, [link]),
          ]),
        ]),
        build('p', { class: 'poster-privacy' }, [
          'L’entreprise voit votre nom, votre date d’inscription et la façon dont vous avez été admis. Elle ne voit jamais qui voyage avec qui, ni les horaires, ni les montants que les collègues se doivent.',
        ]),
        build('p', { class: 'poster-note' }, [
          'Affiche de démonstration\u00a0: ce code et ce lien ne fonctionnent pas.',
        ]),
      ]),
    ]);

  const buildInvitation = ({ code, link, onCopy, onPrint, onRenew }) => {
    const linkField = build('input', {
      id: 'invitation-link',
      class: 'field',
      type: 'text',
      readonly: '',
      value: link,
    });

    return [
      buildScreenHeader('Invitation', 'Invitez vos salariés avec un code, un lien ou une affiche.'),
      build('div', { class: 'pair' }, [
        buildCard('Code de l’entreprise', [
          build('p', { class: 'company-code', id: 'company-code' }, [code]),
          build('div', { class: 'field-group' }, [
            build('label', { for: 'invitation-link' }, ['Lien d’invitation']),
            linkField,
          ]),
          build('div', { class: 'actions' }, [
            buildButton({
              label: 'Copier le lien',
              className: 'button button-secondary',
              id: 'copy-link',
              onClick: () => onCopy(linkField),
            }),
            buildButton({
              label: 'Renouveler le code',
              className: 'button button-danger',
              id: 'renew-code',
              onClick: onRenew,
            }),
          ]),
          build('p', { class: 'caption', id: 'copy-result' }),
          build('p', { class: 'caption' }, [
            'Code et lien d’exemple\u00a0: ils ne mènent nulle part.',
          ]),
        ]),
        buildCard('Adresses validées automatiquement', [
          buildList(data.domains.map((domain) => `@${domain}`)),
          build('p', { class: 'caption' }, [
            'Une personne qui confirme une de ces adresses est inscrite sans attendre. Les autres vous envoient une demande. Cette liste est en lecture seule.',
          ]),
        ]),
      ]),
      build('section', { class: 'card poster-card' }, [
        build('h2', {}, ['Affiche A4']),
        build('div', { class: 'actions' }, [
          buildButton({
            label: 'Imprimer l’affiche',
            className: 'button button-primary',
            id: 'print-poster',
            onClick: onPrint,
          }),
        ]),
        buildPoster(code, link),
      ]),
    ];
  };

  // Settings

  const buildAccentOption = ({ id, name }, selectedAccent, onAccentChange) => {
    const input = build('input', { type: 'radio', name: 'accent', value: id });
    input.checked = id === selectedAccent;
    input.addEventListener('change', () => onAccentChange(id));

    return build('label', { class: 'accent-option' }, [
      input,
      // The attribute brings the variables of that accent: the swatch follows the theme too.
      build('span', { class: 'swatch', 'data-accent': id, 'aria-hidden': 'true' }),
      name,
    ]);
  };

  /**
   * What the panel says of each colour. `context` completes a name for screen readers, `use` tells
   * what the colour is for, `applied` and `removed` are announced. Only an optional colour has
   * `legend`, `removal` and `removed`.
   */
  const BRAND_TEXTS = {
    main: {
      title: 'Couleur principale',
      context: 'de la couleur principale',
      use: 'Pour les liens, le graphique et l’affiche. Les boutons la prennent aussi, sauf si vous leur choisissez un fond.',
      applied: 'Couleur principale appliquée',
    },
    secondary: {
      title: 'Couleur secondaire',
      legend: 'Couleur secondaire (facultative)',
      context: 'de la couleur secondaire',
      use: 'Pour les fonds doux et le bandeau de l’affiche. Sans elle, ils viennent de la couleur principale.',
      applied: 'Couleur secondaire appliquée',
      removal: 'Retirer la couleur secondaire',
      removed: 'Couleur secondaire retirée.',
    },
    surface: {
      title: 'Fond des sections',
      legend: 'Fond des sections (facultatif)',
      context: 'du fond des sections',
      use: 'Pour les sections de chaque écran, l’en-tête, les champs et les fenêtres de confirmation. Le fond de la page, l’affiche et la feuille du bilan ne changent pas.',
      applied: 'Fond des sections appliqué',
      removal: 'Retirer le fond des sections',
      removed: 'Fond des sections retiré.',
    },
    button: {
      title: 'Fond des boutons',
      legend: 'Fond des boutons (facultatif)',
      context: 'du fond des boutons',
      use: 'Pour le fond des boutons pleins, et pour le texte et le contour des autres. Sans lui, ils suivent la couleur principale. Les boutons rouges et celui du bandeau d’avertissement ne changent pas.',
      applied: 'Fond des boutons appliqué',
      removal: 'Retirer le fond des boutons',
      removed: 'Fond des boutons retiré.',
    },
  };
  const PLACE_LABELS = {
    main: {
      light: 'En clair',
      lightSoftText: 'Texte sur fond doux en clair',
      dark: 'En sombre',
      darkSoftText: 'Texte sur fond doux en sombre',
      paper: 'Sur l’affiche',
    },
    secondary: { light: 'Fonds doux en clair', dark: 'Fonds doux en sombre' },
    surface: { light: 'Sections en clair', dark: 'Sections en sombre' },
    button: {
      fill: 'Fond des boutons pleins',
      lightBorder: 'Contour des boutons pleins en clair',
      lightOutline: 'Texte et contour des autres boutons en clair',
      darkBorder: 'Contour des boutons pleins en sombre',
      darkOutline: 'Texte et contour des autres boutons en sombre',
    },
  };

  const buildBrandLabel = (id, label, role) =>
    build('label', { for: id }, [
      label,
      build('span', { class: 'visually-hidden' }, [` ${BRAND_TEXTS[role].context}`]),
    ]);

  /**
   * The browser sends `change` when the person leaves the code or presses Enter: nothing is judged
   * before. `input` on the picker is only a preview. Its `change` says less than its name: some
   * browsers send it at each movement, or when the picker is closed without a choice.
   */
  const buildBrandFields = (role, { onPreview, onPick, onCode }) => {
    const pickerId = `brand-${role}-picker`;
    const codeId = `brand-${role}-code`;
    const picker = build('input', { id: pickerId, class: 'field field-picker', type: 'color' });
    picker.addEventListener('input', () => onPreview(role, picker.value));
    picker.addEventListener('change', () => onPick(role, picker.value));
    const code = build('input', {
      id: codeId,
      class: 'field',
      type: 'text',
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      'aria-describedby': `brand-${role}-use brand-help brand-${role}-error`,
    });
    code.addEventListener('change', () => onCode(role, code.value));

    return [
      build('div', { class: 'brand-fields' }, [
        build('div', { class: 'field-group' }, [
          buildBrandLabel(pickerId, 'Nuancier', role),
          picker,
        ]),
        build('div', { class: 'field-group' }, [
          buildBrandLabel(codeId, 'Code hexadécimal', role),
          code,
        ]),
      ]),
      build('p', { class: 'field-error', id: `brand-${role}-error` }),
    ];
  };

  const buildBrandColour = (role, { onRemove, ...callbacks }) => {
    const { title, legend = title, use, removal } = BRAND_TEXTS[role];
    const removeButtons = logic.OPTIONAL_BRAND_ROLES.includes(role)
      ? [
          buildButton({
            label: removal,
            className: 'button button-danger',
            id: `remove-${role}`,
            onClick: () => onRemove(role),
          }),
        ]
      : [];

    return build('fieldset', { class: 'brand-colour' }, [
      build('legend', {}, [legend]),
      build('p', { class: 'caption', id: `brand-${role}-use` }, [use]),
      ...buildBrandFields(role, callbacks),
      ...removeButtons,
    ]);
  };

  /** Built once with the screen, then updated in place by app.js, and hidden under another accent. */
  const buildBrandPanel = (callbacks) =>
    build('div', { class: 'brand-panel', id: 'brand-panel' }, [
      ...logic.BRAND_ROLES.map((role) => buildBrandColour(role, callbacks)),
      build('p', { class: 'caption', id: 'brand-help' }, [
        'Exemple de code\u00a0: #E4002B. Cherchez le code hexadécimal dans la charte graphique de l’entreprise. Les valeurs RVB, CMJN ou Pantone ne sont pas acceptées.',
      ]),
      build('div', { class: 'adjustments', id: 'brand-adjustments' }),
    ]);

  const buildShade = (label, colour) => {
    const swatch = build('span', { class: 'swatch', 'aria-hidden': 'true' });
    swatch.style.setProperty('background', colour);

    return build('li', { class: 'shade' }, [
      swatch,
      `${label}\u00a0: ${colours.formatCode(colour)}`,
    ]);
  };

  /** For each entered colour that is not applied as it is: the entered one, then the applied ones. */
  const buildAdjustments = (brand) => {
    const adjustments = colours.listAdjustments(brand);
    if (adjustments.length === 0) {
      return [];
    }

    const groups = logic.BRAND_ROLES.map((role) => ({
      role,
      uses: adjustments.filter((a) => a.role === role),
    })).filter(({ uses }) => uses.length > 0);

    // The only two colours that the band can take, whatever the others in the list.
    const bandColour = brand.secondary === null ? 'principale' : 'secondaire';

    return [
      build('p', { class: 'caption' }, [
        `Pour que tout reste lisible, une teinte plus claire ou plus foncée remplace chaque couleur ci-dessous aux endroits indiqués. Le bandeau de l’affiche garde la couleur ${bandColour} exacte.`,
      ]),
      ...groups.map(({ role, uses }) =>
        build('div', {}, [
          build('p', { class: 'adjustment-title' }, [BRAND_TEXTS[role].title]),
          build('ul', { class: 'shades' }, [
            buildShade('Choisie', brand[role]),
            ...uses.map(({ place, applied }) => buildShade(PLACE_LABELS[role][place], applied)),
          ]),
        ]),
      ),
    ];
  };

  const buildLogoCard = (onLogoChoice) => {
    const input = build('input', {
      id: 'logo-file',
      class: 'field',
      type: 'file',
      accept: logic.LOGO_TYPES.join(','),
      'aria-describedby': 'logo-help logo-error',
    });
    input.addEventListener('change', () => onLogoChoice(input));

    return buildCard('Logo', [
      build('div', { class: 'field-group' }, [
        build('label', { for: 'logo-file' }, ['Choisir le logo de l’entreprise']),
        input,
        build('p', { class: 'field-error', id: 'logo-error' }),
        build('p', { class: 'caption', id: 'logo-help' }, [
          'PNG, JPEG ou WebP, 2\u00a0Mo et 5\u00a0000 pixels de côté au maximum. Le logo est toujours affiché sur un fond blanc.',
        ]),
      ]),
      buildLogoPlate('current-logo', `Logo de ${data.companyName}`),
      build('div', { class: 'actions', id: 'logo-actions' }),
      build('p', { class: 'caption' }, [
        'L’image reste dans cet onglet. Elle apparaît dans l’en-tête, sur l’affiche et sur le bilan annuel.',
      ]),
    ]);
  };

  const buildRemoveLogoButton = (onRemove) =>
    buildButton({
      label: 'Retirer le logo',
      className: 'button button-danger',
      id: 'remove-logo',
      onClick: onRemove,
    });

  /** The logo and what comes with it are filled by app.js, as the read of a file ends later. */
  const buildSettings = ({ selectedAccent, onAccentChange, brandCallbacks, onLogoChoice }) => [
    buildScreenHeader('Réglages', 'L’apparence de votre espace.'),
    build('div', { class: 'pair' }, [
      buildCard('Couleur', [
        build('fieldset', {}, [
          build('legend', {}, ['Couleur d’accent']),
          ...[...data.accents, data.brandAccent].map((accent) =>
            buildAccentOption(accent, selectedAccent, onAccentChange),
          ),
        ]),
        buildBrandPanel(brandCallbacks),
        build('p', { class: 'caption' }, [
          'La couleur s’applique tout de suite. Toutes restent lisibles, en clair comme en sombre.',
        ]),
      ]),
      buildLogoCard(onLogoChoice),
      buildCard('Aperçu', [
        build('div', { class: 'company', id: 'preview-company' }, [
          buildLogoPlate('company-logo'),
          build('p', { class: 'company-name' }, [data.companyName]),
        ]),
        build(
          'div',
          {
            class: 'preview',
            role: 'img',
            'aria-label':
              'Sur le fond de la page, une section avec un bouton plein, un bouton à contour, un lien et une étiquette, dans les couleurs appliquées',
          },
          [
            build('div', { class: 'preview-section' }, [
              build('span', { class: 'button button-primary' }, ['Bouton plein']),
              build('span', { class: 'button button-secondary' }, ['Bouton à contour']),
              build('span', { class: 'preview-link' }, ['Lien']),
              build('span', { class: 'chip' }, ['Étiquette']),
            ]),
          ],
        ),
      ]),
      buildCard('Entreprise', [
        build('dl', { class: 'read-only' }, [
          build('dt', {}, ['Nom de l’entreprise']),
          build('dd', {}, [data.companyName]),
        ]),
        build('p', { class: 'caption' }, ['Le nom est en lecture seule.']),
      ]),
    ]),
  ];

  demo.views = {
    BRAND_TEXTS,
    buildAdjustments,
    buildDashboard,
    buildEmployees,
    buildInvitation,
    buildMemberList,
    buildMonthFigures,
    buildRemoveLogoButton,
    buildReport,
    buildReportSheet,
    buildRequestList,
    buildSettings,
    describeMemberCount,
    fillLogoPlate,
  };
})();
