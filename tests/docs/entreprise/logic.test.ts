import { runDemoScripts, type DemoState, type MonthFacts } from '../../utils/companyDemo';

const { data, logic } = runDemoScripts(['data.js', 'colours.js', 'logic.js']);

const publish = (facts: Partial<MonthFacts>) =>
  logic.toPublishedMonth({
    month: '2026-11',
    registered: 80,
    active: 40,
    trips: 100,
    groupCount: 9,
    ...facts,
  });

describe('figures of a closed month', () => {
  it('rounds active people and trips down to a multiple of 5, and keeps the exact registrations', () => {
    expect(publish({ registered: 83, active: 34, trips: 129 })).toEqual({
      month: '2026-11',
      registered: 83,
      active: 30,
      trips: 125,
    });
  });

  it.each([
    // From 50 registered people, the threshold is 5 on both sides.
    { registered: 50, active: 4, shown: null },
    { registered: 50, active: 5, shown: 5 },
    { registered: 50, active: 45, shown: 45 },
    { registered: 50, active: 46, shown: null },
    // Below 50, it is 10 on both sides.
    { registered: 49, active: 9, shown: null },
    { registered: 49, active: 10, shown: 10 },
    { registered: 49, active: 39, shown: 35 },
    { registered: 49, active: 40, shown: null },
  ])(
    'shows $shown for $active active people out of $registered',
    ({ registered, active, shown }) => {
      expect(publish({ registered, active }).active).toBe(shown);
    },
  );

  it('hides the trips with the active people', () => {
    expect(publish({ active: 4 }).trips).toBeNull();
  });

  it('hides both figures below 3 groups', () => {
    expect(publish({ groupCount: 2 })).toMatchObject({ active: null, trips: null });
    expect(publish({ groupCount: 3 })).toMatchObject({ active: 40, trips: 100 });
  });

  it('hides both figures when the trips would round down to 0', () => {
    expect(publish({ trips: 0 })).toMatchObject({ active: null, trips: null });
    expect(publish({ trips: 4 })).toMatchObject({ active: null, trips: null });
    expect(publish({ trips: 5 })).toMatchObject({ active: 40, trips: 5 });
  });

  it('gives neither the reason nor the number of groups', () => {
    expect(Object.keys(publish({ groupCount: 2 }))).toEqual([
      'month',
      'registered',
      'active',
      'trips',
    ]);
    expect(logic.formatFigure(null)).toBe('non affiché');
  });
});

describe('demo data', () => {
  it('covers June to November 2026, with at least one hidden month', () => {
    const months = logic.listPublishedMonths();

    expect(months.map(({ month }) => month)).toEqual([
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    expect(months.some(({ trips }) => trips === null)).toBe(true);
    expect(months.some(({ active }) => active === null)).toBe(true);
  });

  it('counts as many registrations as the list of members has at the end of each month', () => {
    for (const { month, registered } of data.closedMonths) {
      const joined = data.members.filter(({ joinedOn }) => joinedOn.slice(0, 7) <= month);

      expect({ month, registered: joined.length }).toEqual({ month, registered });
    }
  });

  it('has 48 different members, and only reserved links and domains', () => {
    expect(new Set(data.members.map(({ name }) => name)).size).toBe(48);
    expect(data.domains.every((domain) => domain.endsWith('.example'))).toBe(true);
    expect(new URL(data.invitationBaseUrl).hostname).toMatch(/\.example$/);
  });
});

describe('requests and members', () => {
  const initialState = logic.createInitialState();

  it('adds an accepted person to the members, on the day of the demo', () => {
    const state = logic.acceptRequest(initialState, 'request-1');

    expect(logic.listRequests(state)).toHaveLength(2);
    expect(logic.listMembers(state)).toHaveLength(49);
    expect(logic.listMembers(state)).toContainEqual(
      expect.objectContaining({ name: 'Margot Sentebrise', joinedOn: data.today }),
    );
  });

  it('forgets a refused person', () => {
    const state = logic.refuseRequest(initialState, 'request-1');

    expect(logic.listRequests(state).map(({ id }) => id)).toEqual(['request-2', 'request-3']);
    expect(logic.listMembers(state)).toHaveLength(48);
  });

  it('answers a request only once', () => {
    const state = logic.refuseRequest(initialState, 'request-1');

    expect(logic.acceptRequest(state, 'request-1')).toBe(state);
    expect(logic.acceptRequest(state, 'unknown')).toBe(state);
  });

  it('removes a member, including one accepted during the demo', () => {
    const accepted = logic.acceptRequest(initialState, 'request-1');
    const state = logic.removeMember(logic.removeMember(accepted, 'member-1'), 'request-1');

    expect(logic.listMembers(state)).toHaveLength(47);
    expect(logic.listRequests(state)).toHaveLength(2);
    expect(logic.removeMember(state, 'member-1')).toBe(state);
  });

  it('sorts names in French order and finds them without accents or case', () => {
    const members = logic.listMembers(initialState);
    const names = members.map(({ name }) => name);

    expect(names.indexOf('Élodie Chantebrise')).toBeLessThan(names.indexOf('Fabrice Montrivage'));
    expect(logic.filterMembers(members, ' ELODIE ')).toHaveLength(1);
    expect(logic.filterMembers(members, 'chantebrise élo')).toHaveLength(1);
    expect(logic.filterMembers(members, '')).toHaveLength(48);
    expect(logic.filterMembers(members, 'zzz')).toHaveLength(0);
  });
});

describe('company code', () => {
  it('gives a different code at each renewal', () => {
    const codes = new Set<string>();
    let state = logic.createInitialState();
    for (let i = 0; i < 1000; i += 1) {
      codes.add(logic.getCompanyCode(state));
      state = logic.renewCode(state);
    }

    expect(codes.size).toBe(1000);
  });

  it('puts the code in the link', () => {
    const state = logic.createInitialState();

    expect(logic.getCompanyCode(state)).toMatch(/^EXEMPLE-[B-DF-HJ-NP-TV-Z2-9]{4}$/);
    expect(logic.getInvitationLink(state)).toBe(
      `https://taftafgo.example/rejoindre/${logic.getCompanyCode(state)}`,
    );
  });
});

describe('dates', () => {
  it('writes them in French', () => {
    expect(logic.formatDate('2026-07-01')).toBe('1er juillet 2026');
    expect(logic.formatDate('2026-12-09')).toBe('9 décembre 2026');
    expect(logic.formatMonth('2026-08')).toBe('Août 2026');
  });
});

describe('company logo', () => {
  const MAX_BYTES = 2 * 1024 * 1024;
  const PNG_START = 'data:image/png;base64,';

  it.each(['image/png', 'image/jpeg', 'image/webp'])('accepts %s up to 2 MB', (type) => {
    expect(logic.describeLogoFileProblem({ type, size: MAX_BYTES })).toBeNull();
    expect(logic.describeLogoFileProblem({ type, size: MAX_BYTES + 1 })).toContain(
      'dépasse 2\u00a0Mo',
    );
  });

  it.each(['image/svg+xml', 'image/gif', 'application/pdf', 'text/html', ''])(
    'refuses the type %j and gives the accepted ones',
    (type) => {
      expect(logic.describeLogoFileProblem({ type, size: 10 })).toContain('PNG, JPEG ou WebP');
    },
  );

  it.each([
    { width: 1, height: 1, problem: null },
    { width: 5000, height: 5000, problem: null },
    { width: 5001, height: 10, problem: expect.stringContaining('5\u00a0000 pixels') },
    { width: 10, height: 5001, problem: expect.stringContaining('5\u00a0000 pixels') },
    { width: 0, height: 10, problem: logic.UNREADABLE_LOGO_MESSAGE },
    { width: 10, height: 0, problem: logic.UNREADABLE_LOGO_MESSAGE },
  ])('checks an image of $width x $height', ({ width, height, problem }) => {
    expect(logic.describeLogoDimensionsProblem({ width, height })).toEqual(problem);
  });

  it.each([
    { source: [100, 50], fitted: [100, 50] },
    { source: [320, 320], fitted: [320, 320] },
    { source: [1600, 400], fitted: [320, 80] },
    { source: [400, 1600], fitted: [80, 320] },
    { source: [5000, 1], fitted: [320, 1] },
  ])(
    'fits $source in the square without enlarging it',
    ({ source: [width = 0, height = 0], fitted }) => {
      expect(logic.fitLogo({ width, height })).toEqual({ width: fitted[0], height: fitted[1] });
    },
  );

  it.each(['iVBORw0KGgo=', 'iVBORw0KGg==', 'ab+/', 'A'.repeat(550000)])(
    'takes back a stored PNG',
    (content) => {
      expect(logic.parseStoredLogo(`${PNG_START}${content}`)).toBe(`${PNG_START}${content}`);
    },
  );

  it.each([
    null,
    undefined,
    12,
    '',
    'data:,',
    PNG_START,
    `${PNG_START}====`,
    `${PNG_START}ab=c`,
    `${PNG_START}abcd\n`,
    `${PNG_START}ab" onerror="x`,
    ` ${PNG_START}abcd`,
    'data:image/svg+xml;base64,abcd',
    'data:image/jpeg;base64,abcd',
    'https://taftafgo.example/logo.png',
  ])('ignores the stored value %j', (value) => {
    expect(logic.parseStoredLogo(value)).toBeNull();
  });

  it('ignores a stored PNG that is too long to come from the demo', () => {
    expect(logic.parseStoredLogo(`${PNG_START}${'A'.repeat(700000)}`)).toBeNull();
  });
});

describe('colours of the charter', () => {
  const initialState = logic.createInitialState();
  const forestState = logic.selectAccent(initialState, 'FOREST');

  it('start from the selected accent, without an optional one', () => {
    const state = logic.selectAccent(forestState, 'CUSTOM');

    expect(state.accent).toBe('CUSTOM');
    expect(state.brand).toEqual({
      main: '#1e6b52',
      secondary: null,
      surface: null,
      button: null,
    });
  });

  it.each(['secondary', 'surface', 'button'])('take and lose the optional one: %s', (role) => {
    const state = logic.selectAccent(initialState, 'CUSTOM');
    const colouredState = logic.setBrandColour(state, role, '#ffe600');

    expect(colouredState.brand).toEqual({ ...state.brand, [role]: '#ffe600' });
    expect(logic.setBrandColour(colouredState, role, null)).toEqual(state);
  });

  it('wait under another accent until they are chosen again', () => {
    const state = logic.setBrandColour(
      logic.selectAccent(initialState, 'CUSTOM'),
      'main',
      '#e4002b',
    );
    const returnedState = logic.selectAccent(logic.selectAccent(state, 'OCEAN'), 'CUSTOM');

    expect(returnedState).toEqual(state);
  });

  it('refuse what is not a colour, and a missing main colour', () => {
    const state = logic.selectAccent(initialState, 'CUSTOM');

    expect(logic.setBrandColour(state, 'main', null)).toBe(state);
    expect(logic.setBrandColour(state, 'main', '#E4002B')).toBe(state);
    for (const role of ['secondary', 'surface', 'button']) {
      expect(logic.setBrandColour(state, role, 'red')).toBe(state);
      expect(logic.setBrandColour(state, role, '#FFE600')).toBe(state);
    }
  });
});

describe('yearly report', () => {
  const { closedMonths, yearGroups } = data;
  const shownMonths = ['2026-07', '2026-09', '2026-10', '2026-11'];
  const group = (trips: number, oneWayKm: number | null = 10, participants = trips * 2) => ({
    trips,
    participants,
    oneWayKm,
  });
  const report = (change: Partial<Parameters<typeof logic.buildYearReport>[0]>) =>
    logic.buildYearReport({ closedMonths, yearGroups, headcount: 240, ...change });

  it('is made of the figures shown for each month', () => {
    expect(report({})).toEqual({
      firstMonth: '2026-06',
      lastMonth: '2026-11',
      shownMonths,
      hiddenMonths: ['2026-06', '2026-08'],
      headcount: 240,
      registered: 48,
      averageActive: 21,
      share: 8,
      trips: 320,
      kilometres: 11500,
      occupancy: 2.3,
    });
  });

  it('takes the headcount of the state', () => {
    const state = logic.createInitialState();

    expect(logic.getYearReport(state)).toEqual(report({ headcount: null }));
    expect(logic.getYearReport(logic.setHeadcount(state, 240))).toEqual(report({}));
  });

  it('rounds the average and the employees per car down', () => {
    const twoMonths = closedMonths.filter(({ month }) => ['2026-07', '2026-10'].includes(month));
    const groups = Array.from({ length: 5 }, () => group(50, 10, 118));

    // 17.5 active people, and 2.36 employees per car.
    expect(report({ closedMonths: twoMonths, yearGroups: groups })).toMatchObject({
      averageActive: 17,
      occupancy: 2.3,
    });
  });

  it('has groups that add up to the trips of the shown months', () => {
    const count = (trips: number[]) => trips.reduce((total, trip) => total + trip, 0);
    const shownFacts = closedMonths.filter(({ month }) => shownMonths.includes(month));

    expect(count(yearGroups.map(({ trips }) => trips))).toBe(
      count(shownFacts.map(({ trips }) => trips)),
    );
  });

  it('has no figure when every month is hidden, except the registered employees', () => {
    const hiddenMonths = closedMonths.filter(({ month }) => !shownMonths.includes(month));

    expect(report({ closedMonths: hiddenMonths })).toMatchObject({
      shownMonths: [],
      registered: 25,
      averageActive: null,
      share: null,
      trips: null,
    });
  });

  it('has no share without a headcount', () => {
    expect(report({ headcount: null })).toMatchObject({ share: null, averageActive: 21 });
  });

  it.each([
    ['fewer than five groups', [group(50), group(50), group(50), group(50)], null, null],
    ['five groups', [group(50), group(50), group(50), group(50), group(50)], 5000, 2],
    ['a group at half', [group(100), group(25), group(25), group(25), group(25)], 4000, 2],
    ['a group above half', [group(104), group(25), group(25), group(25), group(25)], null, null],
    [
      'a distance that makes a group weigh more than half',
      [group(50, 50), group(50), group(50), group(50), group(50)],
      null,
      2,
    ],
    [
      'exactly 80 % of known distances',
      [group(40), group(40), group(40), group(40), group(40), group(50, null)],
      null,
      2,
    ],
    [
      'more than 80 % of known distances',
      [group(40), group(40), group(40), group(40), group(40), group(49, null)],
      4000,
      2,
    ],
    [
      'known distances in four groups only',
      [group(50), group(50), group(50), group(50), group(5, null)],
      null,
      2,
    ],
    ['fewer than 500 km', [group(4), group(4), group(4), group(4), group(4)], null, 2],
    ['no group', [], null, null],
  ])('with %s', (_case, groups, kilometres, occupancy) => {
    expect(report({ yearGroups: groups })).toMatchObject({ kilometres, occupancy });
  });

  it.each([
    [{ headcount: null, share: null }, 'non calculée'],
    [{ headcount: 240, share: null }, 'non affiché'],
    [{ headcount: 240, share: 0 }, 'moins de 1\u00a0%'],
    [{ headcount: 240, share: 8 }, '8\u00a0%'],
  ])('writes the share %j', (values, text) => {
    expect(logic.formatShare(values)).toBe(text);
  });

  it.each([
    [2, '2,0'],
    [2.3, '2,3'],
    [null, 'non affiché'],
  ])('writes the occupancy %p', (occupancy, text) => {
    expect(logic.formatOccupancy(occupancy)).toBe(text);
  });

  it.each([
    [[], ''],
    [['2026-06'], 'juin'],
    [['2026-06', '2026-08'], 'juin et août'],
    [['2026-06', '2026-08', '2026-10'], 'juin, août et octobre'],
  ])('names the months %j', (months, text) => {
    expect(logic.formatMonthNames(months)).toBe(text);
  });
});

describe('headcount', () => {
  it.each([
    ['', null],
    ['  ', null],
    ['240', 240],
    [' 1 200 ', 1200],
    ['1\u00a0200', 1200],
    ['48', 48],
    ['1000000', 1000000],
  ])('accepts %j', (text, headcount) => {
    expect(logic.describeHeadcountProblem(text)).toBeNull();
    expect(logic.parseHeadcount(text)).toBe(headcount);
  });

  it.each([
    ['0', /inférieur au nombre de salariés inscrits fin novembre 2026\u00a0: 48\./],
    ['47', /inférieur/],
    ['-240', /nombre entier/],
    ['240,5', /nombre entier/],
    ['1e3', /nombre entier/],
    ['1000001', /1\u00a0000\u00a0000/],
  ])('refuses %j', (text, problem) => {
    expect(logic.describeHeadcountProblem(text)).toMatch(problem);
    expect(logic.parseHeadcount(text)).toBeNull();
  });

  it('leaves the state as it is with a number out of the limits', () => {
    const state = logic.setHeadcount(logic.createInitialState(), 240);

    expect(logic.setHeadcount(state, 47)).toBe(state);
    expect(logic.setHeadcount(state, 48.5)).toBe(state);
    expect(logic.setHeadcount(state, null).headcount).toBeNull();
  });
});

describe('stored state', () => {
  const initialState = logic.createInitialState();
  const brand = {
    main: '#e4002b',
    secondary: '#ffe600',
    surface: '#fff0e0',
    button: '#0b1f3a',
  };
  const usedState: DemoState = {
    version: 2,
    month: '2026-08',
    accent: 'CUSTOM',
    brand,
    headcount: 240,
    codeNumber: 3,
    acceptedIds: ['request-1'],
    refusedIds: ['request-2'],
    removedIds: ['member-4', 'request-1'],
  };

  it('is read back as it was written', () => {
    expect(logic.parseStoredState(JSON.stringify(usedState))).toEqual(usedState);
  });

  it.each([
    { brand: { ...brand, secondary: null, surface: null, button: null } },
    { brand: { ...brand, surface: null } },
    { brand: { ...brand, button: null } },
    { accent: 'OCEAN' },
    { accent: 'OCEAN', brand: null },
    { headcount: null },
    { headcount: 48 },
  ])('is read back with %j', (change) => {
    const state = { ...usedState, ...change };

    expect(logic.parseStoredState(JSON.stringify(state))).toEqual(state);
  });

  it.each([
    { accent: 'CUSTOM', brand: { main: '#e4002b', secondary: '#ffe600' } },
    { accent: 'CUSTOM', brand: { main: '#e4002b', secondary: null } },
    { accent: 'OCEAN', brand: { main: '#e4002b', secondary: '#ffe600' } },
  ])('keeps the colours of the version that had only two of them, with %j', (change) => {
    const state = { ...usedState, ...change };

    expect(logic.parseStoredState(JSON.stringify(state))).toEqual({
      ...state,
      brand: { ...change.brand, surface: null, button: null },
    });
  });

  it('keeps the answers of the version that had no headcount', () => {
    const state = { ...usedState, headcount: undefined };

    expect(logic.parseStoredState(JSON.stringify(state))).toEqual({
      ...usedState,
      headcount: null,
    });
  });

  it.each([null, '', '{', 'null', '[]', '12', '"text"', '{}'])('ignores %j', (text) => {
    expect(logic.parseStoredState(text)).toEqual(initialState);
  });

  it.each([
    { version: 1 },
    { month: '2026-12' },
    { month: null },
    { accent: 'PINK' },
    { brand: null },
    { brand: undefined },
    { brand: [] },
    { brand: '#e4002b' },
    { brand: { main: '#e4002b' } },
    { brand: { main: null, secondary: '#e4002b' } },
    { brand: { main: '#E4002B', secondary: null } },
    { brand: { main: '#fa0', secondary: null } },
    { brand: { main: '#e4002b;color:red', secondary: null } },
    { brand: { main: '#e4002b\n', secondary: null } },
    { brand: { main: ['#e4002b'], secondary: null } },
    { brand: { main: '#e4002b', secondary: 'red' } },
    { brand: { ...brand, surface: 'red' } },
    { brand: { ...brand, surface: '#FFF0E0' } },
    { brand: { ...brand, surface: ['#fff0e0'] } },
    { brand: { ...brand, button: '#fa0' } },
    { brand: { ...brand, button: '#0b1f3a;x:y' } },
    { brand: { ...brand, button: false } },
    { brand: { surface: '#fff0e0', button: '#0b1f3a' } },
    { accent: 'OCEAN', brand: { ...brand, surface: '' } },
    { accent: 'OCEAN', brand: { main: 'red', secondary: null } },
    { accent: 'OCEAN', brand: undefined },
    { headcount: 47 },
    { headcount: 1.5 },
    { headcount: '240' },
    { headcount: 1000001 },
    { codeNumber: -1 },
    { codeNumber: 1.5 },
    { codeNumber: 1000 },
    { codeNumber: '3' },
    { acceptedIds: 'request-1' },
    { acceptedIds: ['member-1'] },
    { acceptedIds: ['request-1', 'request-1'] },
    { refusedIds: ['request-1'] },
    { refusedIds: [null] },
    { removedIds: ['request-3'] },
    { removedIds: ['<img src=x>'] },
    { removedIds: undefined },
  ])('ignores a state with %j', (change) => {
    expect(logic.parseStoredState(JSON.stringify({ ...usedState, ...change }))).toEqual(
      initialState,
    );
  });
});
