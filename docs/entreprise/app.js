/**
 * Runs the company space demo: state, events and hash navigation. The state lives in this tab
 * only (sessionStorage) and holds identifiers, never a name. The logo is kept apart, in the same
 * tab: it is heavy, and what goes wrong with it must not cost the rest.
 */
(() => {
  'use strict';

  const { colours, data, logic, views } = globalThis.CompanyDemo;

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

  /** Only the accent and the swatch of the charter read these values: they can stay under another. */
  const applyBrand = (brand) => {
    for (const [name, value] of colours.listVariables(brand)) {
      document.documentElement.style.setProperty(name, value);
    }
  };

  const applyAccent = () => {
    applyBrand(logic.getBrand(state));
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
      `${logic.formatMonth(figures.month)}\u00a0: salariés inscrits, ${figures.registered}\u00a0; covoitureurs actifs, ${logic.formatFigure(figures.active)}\u00a0; allers-retours partagés, ${logic.formatFigure(figures.trips)}.`,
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

  // Yearly report

  /** Message under the headcount, drawn by refreshReport. */
  let headcountError = '';

  const refreshReport = () => {
    const sheet = document.getElementById('report-sheet');
    // The screen may have changed since the refresh was asked.
    if (!sheet) {
      return;
    }

    showFieldError(document.getElementById('headcount'), 'headcount-error', headcountError);
    sheet.replaceChildren(views.buildReportSheet(logic.getYearReport(state)));
    refreshLogo();
  };

  const describeHeadcountChange = () => {
    if (headcountError) {
      return headcountError;
    }

    return state.headcount === null
      ? 'Effectif effacé. La part des salariés qui covoiturent n’est plus calculée.'
      : `Part des salariés qui covoiturent avec TafTafGo\u00a0: ${logic.formatShare(logic.getYearReport(state))}.`;
  };

  const applyHeadcount = (text) => {
    headcountError = logic.describeHeadcountProblem(text) ?? '';
    updateState(logic.setHeadcount(state, logic.parseHeadcount(text)));
  };

  const handleHeadcountChange = (text) => {
    applyHeadcount(text);
    refreshAfterPress();
    announce(describeHeadcountChange());
  };

  /** The browser's own print command leaves the focus in the field, whose text is not applied yet. */
  const handleBeforePrint = () => {
    const field = document.getElementById('headcount');
    if (field) {
      applyHeadcount(field.value);
      refreshReport();
    }
  };

  /** A click right after typing comes before the waiting refresh: the sheet must not be an old one. */
  const handleReportPrint = () => {
    refreshReport();
    window.print();
  };

  const renderReport = () => {
    headcountError = '';
    main.replaceChildren(
      ...views.buildReport({
        report: logic.getYearReport(state),
        onHeadcountChange: handleHeadcountChange,
        onPrint: handleReportPrint,
      }),
    );
    refreshLogo();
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

  const INVALID_CODE_MESSAGE =
    'Ce code n’est pas un code hexadécimal. Saisissez un # suivi de 6 chiffres ou lettres de A à F, par exemple #E4002B. La couleur n’a pas changé.';
  /** Safari sends `change` at each movement in the picker: only a colour that stays is stored. */
  const PICK_PAUSE_MS = 500;

  /** Message under each code, drawn by refreshBrandPanel. */
  const codeErrors = Object.fromEntries(logic.BRAND_ROLES.map((role) => [role, '']));
  /** What refreshPickers last put in each picker: found there again, it is no choice. */
  const pickerColours = {};
  /** The colour a picker has just given, { role, colour, timer }, until it is stored. */
  let pendingPick = null;
  /** Missing in an old browser, where the pickers then show the colours of the light theme. */
  const darkThemeQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  let isPressing = false;
  let isRefreshWaiting = false;

  /** An empty message clears the error of that field. */
  const showFieldError = (input, errorId, message) => {
    document.getElementById(errorId).textContent = message;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.removeAttribute('aria-invalid');
    }
  };

  /**
   * What is shown for want of an optional colour: the band of the poster, and the sections and the
   * filled buttons as they are in the theme of the browser.
   */
  const getDefaultColours = (brand) => {
    const { light, dark } = colours.buildShades(brand);
    const { surface, button } = darkThemeQuery?.matches ? dark : light;

    return { secondary: brand.main, surface, button };
  };

  /** A picker cannot be empty: without a colour of its own, it shows the one really applied. */
  const refreshPickers = (roles = logic.BRAND_ROLES) => {
    const brand = logic.getBrand(state);
    const defaultColours = getDefaultColours(brand);
    for (const role of roles) {
      pickerColours[role] = brand[role] ?? defaultColours[role];
      document.getElementById(`brand-${role}-picker`).value = pickerColours[role];
    }
  };

  /** The page follows the theme by itself, not the pickers. One in use keeps what it was given. */
  const handleThemeChange = () => {
    if (!document.getElementById('brand-panel')) {
      return;
    }

    refreshPickers(
      logic.BRAND_ROLES.filter(
        (role) => document.getElementById(`brand-${role}-picker`).value === pickerColours[role],
      ),
    );
  };

  /** Writing in a field moves its caret: one that already holds the right text is left alone. */
  const showCode = (role, colour) => {
    const input = document.getElementById(`brand-${role}-code`);
    const text = colour === null ? '' : colours.formatCode(colour);
    if (input.value !== text) {
      input.value = text;
    }
    codeErrors[role] = '';
  };

  /** Everything around the fields that takes room, or gives it back. */
  const refreshBrandPanel = () => {
    const panel = document.getElementById('brand-panel');
    // The screen may have changed since the refresh was asked.
    if (!panel) {
      return;
    }

    const brand = logic.getBrand(state);
    panel.hidden = state.accent !== data.brandAccent.id;
    for (const [role, message] of Object.entries(codeErrors)) {
      showFieldError(document.getElementById(`brand-${role}-code`), `brand-${role}-error`, message);
    }
    for (const role of logic.OPTIONAL_BRAND_ROLES) {
      const removeButton = document.getElementById(`remove-${role}`);
      // Reached with the Tab key from the code that was just emptied: hidden, it would lose the focus.
      if (brand[role] === null && document.activeElement === removeButton) {
        focusById(`brand-${role}-code`);
      }
      removeButton.hidden = brand[role] === null;
    }
    document.getElementById('brand-adjustments').replaceChildren(...views.buildAdjustments(brand));
  };

  /**
   * A code or a headcount is judged when its field is left, so in the middle of a press or of a
   * Tab. Moving the page at once would take the pressed control from under the pointer, and its
   * click with it. Each refresh does nothing on another screen than its own.
   */
  const refreshAfterPress = () => {
    window.setTimeout(() => {
      if (isPressing) {
        isRefreshWaiting = true;
      } else {
        refreshBrandPanel();
        refreshReport();
      }
    }, 0);
  };

  const handlePressStart = () => {
    isPressing = true;
  };

  const handlePressEnd = () => {
    isPressing = false;
    if (isRefreshWaiting) {
      isRefreshWaiting = false;
      refreshAfterPress();
    }
  };

  const refreshBrand = () => {
    const brand = logic.getBrand(state);
    for (const role of logic.BRAND_ROLES) {
      showCode(role, brand[role]);
    }
    refreshPickers();
    refreshBrandPanel();
  };

  const storeBrandColour = (role, colour) => {
    updateState(logic.setBrandColour(state, role, colour));
    applyAccent();
    refreshPickers();
    refreshAfterPress();
  };

  const applyEnteredColour = (role, colour) => {
    storeBrandColour(role, colour);
    const isAdjusted = colours
      .listAdjustments(logic.getBrand(state))
      .some((adjustment) => adjustment.role === role);
    const suffix = isAdjusted
      ? ' Une teinte plus claire ou plus foncée remplace cette couleur là où c’est nécessaire pour que tout reste lisible.'
      : '';
    announce(`${views.BRAND_TEXTS[role].applied}\u00a0: ${colours.formatCode(colour)}.${suffix}`);
  };

  const cancelPick = () => {
    window.clearTimeout(pendingPick?.timer);
    pendingPick = null;
  };

  /** Also called before any other action, which would otherwise start from the former colour. */
  const applyPick = () => {
    const pick = pendingPick;
    cancelPick();
    if (pick) {
      applyEnteredColour(pick.role, pick.colour);
    }
  };

  const handleAccentChange = (accent) => {
    applyPick();
    updateState(logic.selectAccent(state, accent));
    applyAccent();
    refreshBrand();
    announce(
      accent === data.brandAccent.id
        ? 'Couleurs de votre charte appliquées. Les champs pour les saisir suivent cette liste.'
        : `Couleur appliquée\u00a0: ${data.accents.find(({ id }) => id === accent).name}.`,
    );
  };

  /** The panel of a picker can outlive its field: the screen or the accent may have changed. */
  const canPick = () =>
    state.accent === data.brandAccent.id && document.getElementById('brand-panel') !== null;

  /**
   * Neither stored nor announced. The colour the picker had when it was opened is no choice: it is
   * what remains after a cancel, and for want of an optional colour it is only its default.
   */
  const handleBrandPreview = (role, colour) => {
    if (!canPick()) {
      return;
    }

    if (pendingPick?.role === role) {
      cancelPick();
    } else {
      applyPick();
    }
    const brand = logic.getBrand(state);
    const isChosen = colour !== pickerColours[role];
    applyBrand(isChosen ? { ...brand, [role]: colour } : brand);
    showCode(role, isChosen ? colour : brand[role]);
    refreshAfterPress();
  };

  const handleBrandPick = (role, colour) => {
    handleBrandPreview(role, colour);
    if (canPick() && colour !== pickerColours[role]) {
      pendingPick = { role, colour, timer: window.setTimeout(applyPick, PICK_PAUSE_MS) };
    }
  };

  const removeBrandColour = (role) => {
    showCode(role, null);
    storeBrandColour(role, null);
  };

  const handleBrandRemove = (role) => {
    applyPick();
    removeBrandColour(role);
    focusById(`brand-${role}-code`);
    announce(views.BRAND_TEXTS[role].removed);
  };

  const handleBrandCode = (role, text) => {
    applyPick();
    if (logic.OPTIONAL_BRAND_ROLES.includes(role) && text.trim() === '') {
      const isRemoval = logic.getBrand(state)[role] !== null;
      removeBrandColour(role);
      if (isRemoval) {
        announce(views.BRAND_TEXTS[role].removed);
      }

      return;
    }

    const colour = colours.parseCode(text);
    if (colour === null) {
      codeErrors[role] = INVALID_CODE_MESSAGE;
      refreshAfterPress();
      announce(INVALID_CODE_MESSAGE);
    } else {
      showCode(role, colour);
      applyEnteredColour(role, colour);
    }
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
    if (input) {
      showFieldError(input, 'logo-error', message);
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
      announce('Logo appliqué à l’en-tête, à l’affiche et au bilan annuel.');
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
        brandCallbacks: {
          onPreview: handleBrandPreview,
          onPick: handleBrandPick,
          onCode: handleBrandCode,
          onRemove: handleBrandRemove,
        },
        onLogoChoice: handleLogoChoice,
      }),
    );
    refreshBrand();
    refreshLogo();
  };

  // Navigation

  const SCREENS = {
    'tableau-de-bord': { title: 'Tableau de bord', render: renderDashboard },
    bilan: { title: 'Bilan annuel', render: renderReport },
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
    // Also ends the preview of a picker that was still open when the screen changed.
    applyAccent();
    render();
    document.title = `${title} · Espace entreprise (démonstration)`;
    // The print rules read this attribute: two screens print their sheet alone.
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
    applyPick();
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
    cancelPick();
    updateState(logic.createInitialState());
    updateLogo(null);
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
  window.addEventListener('beforeprint', handleBeforePrint);
  // Safari 13 knows the query but not its events: the pickers then wait for the next refresh.
  darkThemeQuery?.addEventListener?.('change', handleThemeChange);
  document.documentElement.addEventListener('pointerdown', handlePressStart);
  // A context menu can swallow the release: the next key press then ends the wait.
  for (const eventName of ['pointerup', 'pointercancel', 'keydown']) {
    document.documentElement.addEventListener(eventName, handlePressEnd);
  }

  resetButton.hidden = false;
  refreshLogo();
  renderScreen();
})();
