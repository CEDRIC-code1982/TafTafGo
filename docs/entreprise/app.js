/**
 * Runs the company space demo: state, events and hash navigation. The state lives in this tab
 * only (sessionStorage) and holds identifiers, never a name. The logo is kept apart, in the same
 * tab: it is heavy, and what goes wrong with it must not cost the rest.
 */
(() => {
  'use strict';

  const { data, logic, views } = globalThis.CompanyDemo;

  const STORAGE_KEY = 'taftafgo.company-demo';
  const LOGO_STORAGE_KEY = 'taftafgo.company-demo.logo';
  const DEFAULT_SCREEN = 'tableau-de-bord';
  /** Longer than the usual double click delay, shorter than the time to read a name. */
  const ANSWER_PAUSE_MS = 600;

  const main = document.getElementById('contenu');
  const status = document.getElementById('status');
  const dialog = document.getElementById('confirmation');
  const resetButton = document.getElementById('reset-demo');

  /** The storage can throw on a page opened from disk or in private browsing: the demo goes on. */
  const readStorage = (key) => {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  };

  const writeStorage = (text) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, text);
    } catch {
      // Without storage, the state simply does not survive a reload.
    }
  };

  const writeLogoStorage = (text) => {
    try {
      // Removed first: if the new logo does not fit, a reload must not bring the old one back.
      window.sessionStorage.removeItem(LOGO_STORAGE_KEY);
      if (text !== null) {
        window.sessionStorage.setItem(LOGO_STORAGE_KEY, text);
      }
    } catch {
      // As above: the logo simply does not survive a reload.
    }
  };

  let state = logic.parseStoredState(readStorage(STORAGE_KEY));
  let logo = logic.parseStoredLogo(readStorage(LOGO_STORAGE_KEY));
  /** Goes up at each choice, removal or reset: a read started under another number is outdated. */
  let logoTurn = 0;
  let searchText = '';
  let pendingConfirmation = null;
  let lastAnswerTime = -Infinity;

  const applyAccent = () => {
    document.documentElement.setAttribute('data-accent', state.accent);
  };

  const updateState = (nextState) => {
    state = nextState;
    writeStorage(JSON.stringify(state));
  };

  /** A live region ignores a text it already holds: the added space makes it a new one. */
  const announce = (message) => {
    status.textContent = status.textContent === message ? `${message}\u00a0` : message;
  };

  const focusById = (id) => {
    document.getElementById(id)?.focus();
  };

  // Confirmation

  const askConfirmation = ({ title, text, acceptLabel, opener, onAccept }) => {
    // An older browser without <dialog> asks the same question in its own window.
    if (typeof dialog.showModal !== 'function') {
      if (window.confirm(`${title}\n\n${text}`)) {
        onAccept();
      } else {
        opener.focus();
      }

      return;
    }

    document.getElementById('confirmation-title').textContent = title;
    document.getElementById('confirmation-text').textContent = text;
    document.getElementById('confirmation-accept').textContent = acceptLabel;
    pendingConfirmation = { opener, onAccept };
    dialog.returnValue = '';
    dialog.showModal();
  };

  /** Also reached with the Escape key, which leaves the return value empty. */
  const handleDialogClose = () => {
    const confirmation = pendingConfirmation;
    pendingConfirmation = null;
    if (!confirmation) {
      return;
    }

    if (dialog.returnValue === 'accept') {
      confirmation.onAccept();
    } else {
      confirmation.opener.focus();
    }
  };

  // Dashboard

  const handleMonthChange = (month) => {
    updateState(logic.selectMonth(state, month));
    const figures = logic.findPublishedMonth(state.month);
    document.getElementById('month-figures').replaceChildren(views.buildMonthFigures(figures));
    announce(
      `${logic.formatMonth(figures.month)}\u00a0: salariés inscrits, ${figures.registered}\u00a0; covoitureurs actifs, ${logic.formatFigure(figures.active)}\u00a0; trajets partagés, ${logic.formatFigure(figures.trips)}.`,
    );
  };

  const renderDashboard = () => {
    main.replaceChildren(
      ...views.buildDashboard({
        months: logic.listPublishedMonths(),
        selectedMonth: state.month,
        requestCount: logic.listRequests(state).length,
        onMonthChange: handleMonthChange,
      }),
    );
  };

  // Employees

  const listShownMembers = () => logic.filterMembers(logic.listMembers(state), searchText);

  /**
   * Focus goes to the person who took the place, not to a button: a second key press does nothing.
   * A second click is stopped by isDoubleClick.
   */
  const focusPersonAt = (listId, position, fallbackId) => {
    const rows = document.getElementById(listId).querySelectorAll('[data-person]');
    const row = rows[Math.min(position, rows.length - 1)];
    if (row) {
      row.focus();
    } else {
      focusById(fallbackId);
    }
  };

  const refreshRequests = () => {
    document.getElementById('requests').replaceChildren(
      views.buildRequestList(logic.listRequests(state), {
        onAccept: handleAccept,
        onRefuse: handleRefuse,
      }),
    );
  };

  const refreshMembers = () => {
    const shownMembers = listShownMembers();
    const totalCount = logic.listMembers(state).length;
    document.getElementById('member-count').textContent = views.describeMemberCount(
      shownMembers.length,
      totalCount,
    );
    document
      .getElementById('members')
      .replaceChildren(views.buildMemberList(shownMembers, totalCount, handleRemove));
  };

  /** After an answer the next person moves up under the pointer: a double click would answer both. */
  const isDoubleClick = () => window.performance.now() - lastAnswerTime < ANSWER_PAUSE_MS;

  const answerRequest = (id, nextState, message) => {
    if (isDoubleClick()) {
      return;
    }

    lastAnswerTime = window.performance.now();
    const position = logic.listRequests(state).findIndex((r) => r.id === id);
    updateState(nextState);
    refreshRequests();
    refreshMembers();
    focusPersonAt('requests', position, 'requests-title');
    announce(message);
  };

  const handleAccept = (id) => {
    const { name } = logic.listRequests(state).find((r) => r.id === id);
    answerRequest(
      id,
      logic.acceptRequest(state, id),
      `${name} fait maintenant partie des salariés inscrits.`,
    );
  };

  const handleRefuse = (id) => {
    answerRequest(id, logic.refuseRequest(state, id), 'Demande refusée. Le nom est effacé.');
  };

  const handleRemove = (id, opener) => {
    const position = listShownMembers().findIndex((m) => m.id === id);
    const { name } = listShownMembers()[position];
    askConfirmation({
      title: `Retirer ${name}\u00a0?`,
      text: 'Cette personne ne fera plus partie des salariés inscrits. Les chiffres des mois clos ne changent pas.',
      acceptLabel: 'Retirer',
      opener,
      onAccept: () => {
        updateState(logic.removeMember(state, id));
        refreshMembers();
        focusPersonAt('members', position, 'members-title');
        announce(`${name} ne fait plus partie des salariés inscrits.`);
      },
    });
  };

  const handleSearch = (text) => {
    searchText = text;
    refreshMembers();
    announce(document.getElementById('member-count').textContent);
  };

  const renderEmployees = () => {
    searchText = '';
    main.replaceChildren(...views.buildEmployees({ onSearch: handleSearch }));
    refreshRequests();
    refreshMembers();
  };

  // Invitation

  const showCopyResult = (message) => {
    const result = document.getElementById('copy-result');
    // The screen may have changed while the browser was copying.
    if (result) {
      result.textContent = message;
    }
    announce(message);
  };

  const handleCopy = async (linkField) => {
    try {
      await window.navigator.clipboard.writeText(linkField.value);
      showCopyResult('Lien copié.');
    } catch {
      linkField.focus();
      linkField.select();
      showCopyResult('Copie automatique impossible. Le lien est sélectionné\u00a0: copiez-le.');
    }
  };

  const handleRenew = (opener) => {
    askConfirmation({
      title: 'Renouveler le code\u00a0?',
      text: 'Les affiches déjà imprimées et les liens déjà envoyés ne fonctionneront plus. Les salariés déjà inscrits le restent.',
      acceptLabel: 'Renouveler',
      opener,
      onAccept: () => {
        updateState(logic.renewCode(state));
        renderInvitation();
        focusById('renew-code');
        announce(`Nouveau code\u00a0: ${logic.getCompanyCode(state)}.`);
      },
    });
  };

  const renderInvitation = () => {
    main.replaceChildren(
      ...views.buildInvitation({
        code: logic.getCompanyCode(state),
        link: logic.getInvitationLink(state),
        onCopy: handleCopy,
        onPrint: () => window.print(),
        onRenew: handleRenew,
      }),
    );
    refreshLogo();
  };

  // Settings

  const handleAccentChange = (accent) => {
    updateState(logic.selectAccent(state, accent));
    applyAccent();
    announce(`Couleur appliquée\u00a0: ${data.accents.find(({ id }) => id === accent).name}.`);
  };

  /** Fills every place of the logo on the current screen, and in the header. */
  const refreshLogo = () => {
    const hasLogo = logo !== null;
    document.getElementById('company-initials').hidden = hasLogo;
    for (const plate of document.querySelectorAll('[data-logo-alt]')) {
      views.fillLogoPlate(plate, logo);
    }

    const actions = document.getElementById('logo-actions');
    if (actions) {
      document.getElementById('preview-company').hidden = !hasLogo;
      const hasButton = document.getElementById('remove-logo') !== null;
      // A button already there is left alone: it may have the focus, which a new one would lose.
      if (hasButton !== hasLogo) {
        actions.replaceChildren(
          ...(hasLogo ? [views.buildRemoveLogoButton(handleLogoRemove)] : []),
        );
      }
    }
  };

  const updateLogo = (nextLogo) => {
    logoTurn += 1;
    logo = nextLogo;
    writeLogoStorage(logo);
    refreshLogo();
  };

  /** An empty message clears the error. The screen may have changed during the read. */
  const showLogoError = (message) => {
    const input = document.getElementById('logo-file');
    if (!input) {
      return;
    }

    document.getElementById('logo-error').textContent = message;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.removeAttribute('aria-invalid');
    }
  };

  /** A data URL rather than a blob URL, which would forbid reading the canvas on file://. */
  const readAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new window.FileReader();
      reader.addEventListener('load', () => resolve(reader.result));
      reader.addEventListener('error', () => reject(new Error('Unreadable file')));
      reader.readAsDataURL(file);
    });

  const loadImage = (url) =>
    new Promise((resolve, reject) => {
      const image = new window.Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', () => reject(new Error('Unreadable image')));
      image.src = url;
    });

  /** Drawing the image again also drops what a photo carries with it, such as its position. */
  const drawLogo = (image, { width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);

    return canvas.toDataURL('image/png');
  };

  /** Gives either the logo or the problem to show. */
  const readLogo = async (file) => {
    const fileProblem = logic.describeLogoFileProblem(file);
    if (fileProblem) {
      return { problem: fileProblem };
    }

    try {
      const image = await loadImage(await readAsDataUrl(file));
      const dimensions = { width: image.naturalWidth, height: image.naturalHeight };
      const dimensionsProblem = logic.describeLogoDimensionsProblem(dimensions);
      if (dimensionsProblem) {
        return { problem: dimensionsProblem };
      }

      // A canvas that could not be drawn gives an empty URL, refused as a stored one would be.
      const newLogo = logic.parseStoredLogo(drawLogo(image, logic.fitLogo(dimensions)));

      return newLogo ? { newLogo } : { problem: logic.UNREADABLE_LOGO_MESSAGE };
    } catch {
      return { problem: logic.UNREADABLE_LOGO_MESSAGE };
    }
  };

  const handleLogoChoice = async (input) => {
    const [file] = input.files;
    if (!file) {
      return;
    }

    // Emptied at once: a field that keeps its file says nothing when the same one is chosen again.
    input.value = '';
    // Now and not after the read, when the person may have moved on.
    input.focus();
    showLogoError('');
    logoTurn += 1;
    const turn = logoTurn;
    const { newLogo, problem } = await readLogo(file);
    if (turn !== logoTurn) {
      return;
    }

    if (problem) {
      showLogoError(problem);
      announce(problem);
    } else {
      updateLogo(newLogo);
      announce('Logo appliqué à l’en-tête et à l’affiche.');
    }
  };

  const handleLogoRemove = () => {
    updateLogo(null);
    showLogoError('');
    focusById('logo-file');
    announce('Logo retiré.');
  };

  const renderSettings = () => {
    main.replaceChildren(
      ...views.buildSettings({
        selectedAccent: state.accent,
        onAccentChange: handleAccentChange,
        onLogoChoice: handleLogoChoice,
      }),
    );
    refreshLogo();
  };

  // Navigation

  const SCREENS = {
    'tableau-de-bord': { title: 'Tableau de bord', render: renderDashboard },
    salaries: { title: 'Salariés', render: renderEmployees },
    invitation: { title: 'Invitation', render: renderInvitation },
    reglages: { title: 'Réglages', render: renderSettings },
  };

  const getCurrentScreen = () => {
    const name = window.location.hash.slice(1);

    return Object.keys(SCREENS).includes(name) ? name : DEFAULT_SCREEN;
  };

  const renderScreen = () => {
    const name = getCurrentScreen();
    const { title, render } = SCREENS[name];
    render();
    document.title = `${title} · Espace entreprise (démonstration)`;
    // The print rules read this attribute: only the invitation screen prints the poster alone.
    document.body.setAttribute('data-screen', name);
    for (const link of document.querySelectorAll('.page-nav a')) {
      if (link.getAttribute('href') === `#${name}`) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  const handleNavigation = () => {
    status.textContent = '';
    if (dialog.open) {
      // The browser's Back button works under an open dialog: its question no longer applies.
      pendingConfirmation = null;
      dialog.close();
    }
    renderScreen();
    focusById('screen-title');
  };

  const handleReset = () => {
    updateState(logic.createInitialState());
    updateLogo(null);
    applyAccent();
    renderScreen();
    announce('La démonstration est revenue à son point de départ.');
  };

  /** Followed as a normal link, it would replace the screen name in the address. */
  const handleSkip = (event) => {
    event.preventDefault();
    main.focus();
  };

  document.getElementById('skip-link').addEventListener('click', handleSkip);
  document
    .getElementById('confirmation-cancel')
    .addEventListener('click', () => dialog.close('cancel'));
  document
    .getElementById('confirmation-accept')
    .addEventListener('click', () => dialog.close('accept'));
  dialog.addEventListener('close', handleDialogClose);
  resetButton.addEventListener('click', handleReset);
  window.addEventListener('hashchange', handleNavigation);

  resetButton.hidden = false;
  applyAccent();
  refreshLogo();
  renderScreen();
})();
