/**
 * Rules of the company space demo: pure functions over data.js, without DOM, storage or clock.
 * Those on colours are in colours.js.
 */
(() => {
  'use strict';

  const demo = (globalThis.CompanyDemo ??= {});

  const STATE_VERSION = 2;
  const ROUNDING_STEP = 5;
  /** Below this number of registered people, the stricter threshold applies. */
  const SMALL_COMPANY_LIMIT = 50;
  const SMALL_COMPANY_THRESHOLD = 10;
  const THRESHOLD = 5;
  const MIN_GROUP_COUNT = 3;
  /** No vowel and no look-alike sign: a code is read aloud and never spells a word. */
  const CODE_ALPHABET = 'BCDFGHJKMNPQRSTVWXYZ23456789';
  const CODE_LENGTH = 4;
  const CODE_COUNT = 1000;
  /** No SVG: it can hold scripts and links to other files. */
  const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  const LOGO_MAX_BYTES = 2 * 1024 * 1024;
  /** A light file can still unfold into hundreds of megabytes of pixels. */
  const LOGO_MAX_SOURCE_SIDE = 5000;
  const LOGO_SIDE = 320;
  /** A square of LOGO_SIDE that does not compress at all takes about 550,000 characters. */
  const LOGO_MAX_LENGTH = 600000;
  /** Each of these colours of the charter can be `null`: what it colours then keeps its default. */
  const OPTIONAL_BRAND_ROLES = ['secondary', 'surface', 'button'];
  /** In the order of the settings screen. */
  const BRAND_ROLES = ['main', ...OPTIONAL_BRAND_ROLES];
  const UNREADABLE_LOGO_MESSAGE =
    'Cette image est illisible. Vérifiez qu’elle s’ouvre sur votre appareil, ou choisissez un autre fichier.';
  const MONTH_NAMES = [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre',
  ];
  const SHORT_MONTH_NAMES = [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ];

  const roundDown = (value) => Math.floor(value / ROUNDING_STEP) * ROUNDING_STEP;

  const getThreshold = (registered) =>
    registered < SMALL_COMPANY_LIMIT ? SMALL_COMPANY_THRESHOLD : THRESHOLD;

  /**
   * What the company may read about a closed month. `null` means "non affiché": the reason is
   * dropped here on purpose, so that no screen can give it. Both figures are shown or hidden
   * together: trips hidden alone would tell that few groups, or few trips, are behind them.
   * Trips that round down to 0 are hidden too, as a 0 would read as "no trip at all".
   */
  const toPublishedMonth = ({ month, registered, active, trips, groupCount }) => {
    const threshold = getThreshold(registered);
    const areFiguresShown =
      active >= threshold &&
      registered - active >= threshold &&
      groupCount >= MIN_GROUP_COUNT &&
      roundDown(trips) > 0;

    return {
      month,
      registered,
      active: areFiguresShown ? roundDown(active) : null,
      trips: areFiguresShown ? roundDown(trips) : null,
    };
  };

  /** Closed months, oldest first. They take no state: what is done in the demo cannot change them. */
  const listPublishedMonths = () => demo.data.closedMonths.map(toPublishedMonth);

  const findPublishedMonth = (month) => listPublishedMonths().find((m) => m.month === month);

  const formatFigure = (value) => (value === null ? 'non affiché' : String(value));

  const parseMonth = (isoDate) => {
    const [year, month] = isoDate.split('-');

    return { year, monthIndex: Number(month) - 1 };
  };

  const formatMonth = (isoMonth) => {
    const { year, monthIndex } = parseMonth(isoMonth);
    const name = MONTH_NAMES[monthIndex];

    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
  };

  const formatShortMonth = (isoMonth) => SHORT_MONTH_NAMES[parseMonth(isoMonth).monthIndex];

  const formatDate = (isoDate) => {
    const { year, monthIndex } = parseMonth(isoDate);
    const day = Number(isoDate.split('-')[2]);

    return `${day === 1 ? '1er' : day} ${MONTH_NAMES[monthIndex]} ${year}`;
  };

  const createInitialState = () => ({
    version: STATE_VERSION,
    month: demo.data.closedMonths[demo.data.closedMonths.length - 1].month,
    accent: demo.data.accents[0].id,
    /** Colours of the charter, one for each of BRAND_ROLES, once that option has been chosen. */
    brand: null,
    codeNumber: 0,
    acceptedIds: [],
    refusedIds: [],
    removedIds: [],
  });

  const listRequests = (state) =>
    demo.data.requests.filter(
      ({ id }) => !state.acceptedIds.includes(id) && !state.refusedIds.includes(id),
    );

  const listMembers = (state) => {
    const acceptedMembers = demo.data.requests
      .filter(({ id }) => state.acceptedIds.includes(id))
      .map(({ id, name }) => ({
        id,
        name,
        joinedOn: demo.data.today,
        admission: demo.data.Admission.REQUEST,
      }));

    return [...demo.data.members, ...acceptedMembers]
      .filter(({ id }) => !state.removedIds.includes(id))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  };

  /** Lower case, without accents: "elodie" finds "Élodie". */
  const normalizeText = (text) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .trim();

  const filterMembers = (members, query) => {
    const words = normalizeText(query).split(/\s+/);

    return members.filter(({ name }) => {
      const normalizedName = normalizeText(name);

      return words.every((word) => normalizedName.includes(word));
    });
  };

  const isWaiting = (state, id) => listRequests(state).some((r) => r.id === id);

  const acceptRequest = (state, id) =>
    isWaiting(state, id) ? { ...state, acceptedIds: [...state.acceptedIds, id] } : state;

  const refuseRequest = (state, id) =>
    isWaiting(state, id) ? { ...state, refusedIds: [...state.refusedIds, id] } : state;

  const removeMember = (state, id) =>
    listMembers(state).some((m) => m.id === id)
      ? { ...state, removedIds: [...state.removedIds, id] }
      : state;

  const selectMonth = (state, month) =>
    demo.data.closedMonths.some((m) => m.month === month) ? { ...state, month } : state;

  /** Until the company enters its own colours, they start from the selected accent. */
  const getBrand = (state) =>
    state.brand ?? {
      main: demo.data.accents.find(({ id }) => id === state.accent).lightPrimary,
      secondary: null,
      surface: null,
      button: null,
    };

  /** Under another accent, the colours of the charter are kept for when the company comes back. */
  const selectAccent = (state, accent) => {
    if (accent === demo.data.brandAccent.id) {
      return { ...state, accent, brand: getBrand(state) };
    }

    return demo.data.accents.some(({ id }) => id === accent) ? { ...state, accent } : state;
  };

  const isBrand = (value) =>
    isRecord(value) &&
    demo.colours.isColour(value.main) &&
    OPTIONAL_BRAND_ROLES.every(
      (role) => value[role] === null || demo.colours.isColour(value[role]),
    );

  /** `role` is one of BRAND_ROLES. The main colour cannot be `null`. */
  const setBrandColour = (state, role, colour) => {
    const brand = { ...state.brand, [role]: colour };

    return isBrand(brand) ? { ...state, brand } : state;
  };

  const renewCode = (state) => ({ ...state, codeNumber: (state.codeNumber + 1) % CODE_COUNT });

  /** The two primes spread consecutive numbers: each of the CODE_COUNT codes is different. */
  const getCompanyCode = (state) => {
    let rest = (state.codeNumber * 7919 + 104729) % CODE_ALPHABET.length ** CODE_LENGTH;
    let suffix = '';
    for (let i = 0; i < CODE_LENGTH; i += 1) {
      suffix += CODE_ALPHABET[rest % CODE_ALPHABET.length];
      rest = Math.floor(rest / CODE_ALPHABET.length);
    }

    return `${demo.data.codePrefix}-${suffix}`;
  };

  const getInvitationLink = (state) => `${demo.data.invitationBaseUrl}${getCompanyCode(state)}`;

  const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

  const isIdList = (value, knownIds) =>
    Array.isArray(value) &&
    value.every((id) => knownIds.includes(id)) &&
    new Set(value).size === value.length;

  /** The accent of the charter goes with its colours, which can also wait under another accent. */
  const isValidAppearance = ({ accent, brand }) =>
    accent === demo.data.brandAccent.id
      ? isBrand(brand)
      : demo.data.accents.some(({ id }) => id === accent) && (brand === null || isBrand(brand));

  const isValidState = (value) => {
    if (!isRecord(value) || value.version !== STATE_VERSION) {
      return false;
    }

    const requestIds = demo.data.requests.map(({ id }) => id);
    if (!isIdList(value.acceptedIds, requestIds) || !isIdList(value.refusedIds, requestIds)) {
      return false;
    }

    const memberIds = [...demo.data.members.map(({ id }) => id), ...value.acceptedIds];

    return (
      isIdList(value.removedIds, memberIds) &&
      !value.acceptedIds.some((id) => value.refusedIds.includes(id)) &&
      demo.data.closedMonths.some(({ month }) => month === value.month) &&
      isValidAppearance(value) &&
      Number.isInteger(value.codeNumber) &&
      value.codeNumber >= 0 &&
      value.codeNumber < CODE_COUNT
    );
  };

  /** A state stored before the sections and the buttons had their own colours says nothing of them. */
  const addMissingColours = (value) =>
    isRecord(value) && isRecord(value.brand)
      ? { ...value, brand: { surface: null, button: null, ...value.brand } }
      : value;

  /** The text comes from the browser storage, where anything can be: malformed means ignored. */
  const parseStoredState = (text) => {
    try {
      const value = addMissingColours(JSON.parse(text));

      return isValidState(value) ? value : createInitialState();
    } catch {
      return createInitialState();
    }
  };

  /** What is wrong with a chosen file, or `null`. Checked before reading it. */
  const describeLogoFileProblem = ({ type, size }) => {
    if (!LOGO_TYPES.includes(type)) {
      return 'Ce format n’est pas accepté. Choisissez une image PNG, JPEG ou WebP.';
    }

    return size > LOGO_MAX_BYTES
      ? 'Ce fichier dépasse 2\u00a0Mo. Choisissez une image plus légère.'
      : null;
  };

  /** What is wrong with a decoded image, or `null`. Checked before drawing it. */
  const describeLogoDimensionsProblem = ({ width, height }) => {
    if (!(width > 0 && height > 0)) {
      return UNREADABLE_LOGO_MESSAGE;
    }

    return Math.max(width, height) > LOGO_MAX_SOURCE_SIDE
      ? 'Cette image dépasse 5\u00a0000 pixels de côté. Réduisez-la, ou choisissez-en une plus petite.'
      : null;
  };

  /** Keeps the ratio and never enlarges. A very flat image still gets one pixel. */
  const fitLogo = ({ width, height }) => {
    const scale = Math.min(1, LOGO_SIDE / width, LOGO_SIDE / height);

    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
    };
  };

  /** Like the state, the stored logo can be anything: only a PNG written by the demo is taken. */
  const parseStoredLogo = (text) =>
    typeof text === 'string' &&
    text.length <= LOGO_MAX_LENGTH &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(text)
      ? text
      : null;

  demo.logic = {
    BRAND_ROLES,
    LOGO_TYPES,
    OPTIONAL_BRAND_ROLES,
    UNREADABLE_LOGO_MESSAGE,
    acceptRequest,
    createInitialState,
    describeLogoDimensionsProblem,
    describeLogoFileProblem,
    filterMembers,
    findPublishedMonth,
    fitLogo,
    formatDate,
    formatFigure,
    formatMonth,
    formatShortMonth,
    getBrand,
    getCompanyCode,
    getInvitationLink,
    listMembers,
    listPublishedMonths,
    listRequests,
    parseStoredLogo,
    parseStoredState,
    refuseRequest,
    removeMember,
    renewCode,
    selectAccent,
    selectMonth,
    setBrandColour,
    toPublishedMonth,
  };
})();
