/**
 * Rules of the company space demo: pure functions over data.js, without DOM, storage or clock.
 */
(() => {
  'use strict';

  const demo = (globalThis.CompanyDemo ??= {});

  const STATE_VERSION = 1;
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
   * dropped here on purpose, so that no screen can give it.
   */
  const toPublishedMonth = ({ month, registered, active, trips, groupCount }) => {
    const threshold = getThreshold(registered);
    const isActiveShown = active >= threshold && registered - active >= threshold;
    const areTripsShown = isActiveShown && groupCount >= MIN_GROUP_COUNT;

    return {
      month,
      registered,
      active: isActiveShown ? roundDown(active) : null,
      trips: areTripsShown ? roundDown(trips) : null,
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

  const selectAccent = (state, accent) =>
    demo.data.accents.some((a) => a.id === accent) ? { ...state, accent } : state;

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
      demo.data.accents.some(({ id }) => id === value.accent) &&
      Number.isInteger(value.codeNumber) &&
      value.codeNumber >= 0 &&
      value.codeNumber < CODE_COUNT
    );
  };

  /** The text comes from the browser storage, where anything can be: malformed means ignored. */
  const parseStoredState = (text) => {
    try {
      const value = JSON.parse(text);

      return isValidState(value) ? value : createInitialState();
    } catch {
      return createInitialState();
    }
  };

  demo.logic = {
    acceptRequest,
    createInitialState,
    filterMembers,
    findPublishedMonth,
    formatDate,
    formatFigure,
    formatMonth,
    formatShortMonth,
    getCompanyCode,
    getInvitationLink,
    listMembers,
    listPublishedMonths,
    listRequests,
    parseStoredState,
    refuseRequest,
    removeMember,
    renewCode,
    selectAccent,
    selectMonth,
    toPublishedMonth,
  };
})();
