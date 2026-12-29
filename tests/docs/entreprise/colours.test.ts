import { runDemoScripts, type BrandColours } from '../../utils/companyDemo';
import {
  createPaletteReader,
  getContrast,
  listUnreadableControls,
  listUnreadableTexts,
  toPerceivedColour,
  type Palette,
} from '../../utils/companyDemoColours';

const { colours } = runDemoScripts(['colours.js']);

const readLightPalette = createPaletteReader('CUSTOM', 'light');
const readDarkPalette = createPaletteReader('CUSTOM', 'dark');

const toHex = (channels: number[]): string =>
  `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;

/** Every mix of channels from 0 to 255 by `step`, which must divide 255. */
const buildGrid = (step: number): string[] => {
  const levels = Array.from({ length: 255 / step + 1 }, (_, i) => i * step);

  return levels.flatMap((red) =>
    levels.flatMap((green) => levels.map((blue) => toHex([red, green, blue]))),
  );
};

const GREYS = Array.from({ length: 256 }, (_, i) => toHex([i, i, i]));
const NEAR_EXTREMES = ['#000001', '#010000', '#fffffe', '#feffff', '#ffff01', '#0100ff'];
const SECONDARY_COLOURS = [
  '#000000',
  '#ffffff',
  '#777777',
  '#ffe600',
  '#0000ff',
  '#ff0000',
  '#00ff00',
  '#e4002b',
  '#e2f3ec',
  '#1a3353',
];

const readPalettes = (brand: BrandColours): { light: Palette; dark: Palette } => {
  const variables = colours.listVariables(brand);

  return { light: readLightPalette(variables), dark: readDarkPalette(variables) };
};

const listProblems = (brand: BrandColours): string[] => {
  const { light, dark } = readPalettes(brand);

  return [
    ...listUnreadableTexts(light),
    ...listUnreadableControls(light),
    ...listUnreadableTexts(dark),
    ...listUnreadableControls(dark),
  ].map((problem) => `${brand.main} and ${brand.secondary}: ${problem}`);
};

/** The colour of the links, on what they are drawn on, compared to the least that is asked. */
const getMargin = (colour: string, palette: Palette): number =>
  Math.min(
    getContrast(colour, palette['surface-app']) / 4.5,
    getContrast(colour, palette['surface-card']) / 4.5,
    getContrast(colour, palette['warning-bg']) / 3,
  );

const getHueGap = (first: number, second: number): number => {
  const gap = Math.abs(first - second);

  return Math.min(gap, 360 - gap);
};

describe('codes of the graphic charter', () => {
  it.each([
    ['#E4002B', '#e4002b'],
    ['e4002b', '#e4002b'],
    ['  #e4002B\t', '#e4002b'],
    ['#fa0', '#ffaa00'],
    ['FA0', '#ffaa00'],
    ['000000', '#000000'],
  ])('reads %j', (text, colour) => {
    expect(colours.parseCode(text)).toBe(colour);
  });

  it.each([
    '',
    '#',
    '#12',
    '#1234',
    '#12345',
    '#1234567',
    '#e4002b80',
    '##e4002b',
    '#e4 002b',
    '#g4002b',
    'red',
    'rgb(228, 0, 43)',
    '228, 0, 43',
    '0 100 81 11',
    'Pantone 185 C',
    '#e4002b; color: red',
    '#e4002b\n#e4002b',
  ])('refuses %j', (text) => {
    expect(colours.parseCode(text)).toBeNull();
  });

  it('shows a code in capital letters', () => {
    expect(colours.formatCode('#e4002b')).toBe('#E4002B');
  });

  it.each(['#E4002B', 'e4002b', '#fa0', '#e4002b ', '#e4002b\n', '', null, 12, ['#e4002b'], {}])(
    'does not take %j for a stored colour',
    (value) => {
      expect(colours.isColour(value)).toBe(false);
    },
  );
});

describe('readable shades of the graphic charter', () => {
  it('keeps every pair readable with a main colour alone', () => {
    const mainColours = [...buildGrid(17), ...GREYS, ...NEAR_EXTREMES];

    expect(mainColours.flatMap((main) => listProblems({ main, secondary: null }))).toEqual([]);
  });

  it('keeps every pair readable with any secondary colour', () => {
    const mainColours = [...buildGrid(51), ...NEAR_EXTREMES];
    const problems = mainColours.flatMap((main) =>
      SECONDARY_COLOURS.flatMap((secondary) => listProblems({ main, secondary })),
    );

    expect(problems).toEqual([]);
  });

  it('keeps every pair readable whatever the secondary colour', () => {
    const problems = ['#e4002b', '#ffe600', '#808080'].flatMap((main) =>
      buildGrid(51).flatMap((secondary) => listProblems({ main, secondary })),
    );

    expect(problems).toEqual([]);
  });

  it('keeps a readable colour as it is, and stops at the first readable shade otherwise', () => {
    const mistakes: string[] = [];
    let keptCount = 0;
    for (const main of buildGrid(51)) {
      const { light, dark } = readPalettes({ main, secondary: null });
      for (const palette of [light, dark]) {
        const applied = palette['primary'] ?? '';
        const isReadable = getMargin(main, palette) >= 1;
        keptCount += isReadable ? 1 : 0;
        // One step of an 8-bit channel changes the contrast by a few hundredths at most.
        const isNearest = isReadable ? applied === main : getMargin(applied, palette) < 1.03;
        if (!isNearest) {
          mistakes.push(`${main} gives ${applied}`);
        }
      }
    }

    expect(mistakes).toEqual([]);
    expect(keptCount).toBeGreaterThan(50);
  });

  it('keeps the hue of the entered colours', () => {
    const shifts = buildGrid(51).flatMap((main) => {
      const entered = toPerceivedColour(main);
      const { light, dark } = readPalettes({ main, secondary: main });

      return [
        light['primary'],
        light['primary-soft'],
        light['paper-accent'],
        dark['primary'],
        dark['primary-soft'],
      ]
        .map((applied = '') => ({ main, applied, shade: toPerceivedColour(applied) }))
        .filter(({ shade }) => entered.chroma > 0.02 && shade.chroma > 0.02)
        .filter(({ shade }) => getHueGap(entered.hue, shade.hue) > 6);
    });

    expect(shifts).toEqual([]);
  });

  it('gives a grey for a grey', () => {
    const { light, dark } = readPalettes({ main: '#999999', secondary: null });

    for (const colour of [light['primary'], dark['primary'], light['primary-soft']]) {
      expect(toPerceivedColour(colour ?? '').chroma).toBeLessThan(0.005);
    }
  });

  it.each([
    [{ main: '#ffffff', secondary: null }, '#ffffff'],
    [{ main: '#0b1f3a', secondary: '#ffe600' }, '#ffe600'],
  ])('gives the exact colour to the band of the poster with %j', (brand, band) => {
    const { light, dark } = readPalettes(brand);

    expect([light['paper-band'], dark['paper-band']]).toEqual([band, band]);
  });

  it('moves a secondary colour no further than needed, and leaves it its colour', () => {
    const mistakes = ['#1e6b52', '#e4002b', '#0b1f3a', '#ffe600'].flatMap((main) =>
      SECONDARY_COLOURS.flatMap((secondary) => {
        const { light, dark } = readPalettes({ main, secondary });

        return [
          { palette: light, limit: 0.92 },
          { palette: dark, limit: 0.32 },
        ]
          .filter(({ palette, limit }) => {
            const applied = palette['primary-soft'] ?? '';
            const { lightness, chroma } = toPerceivedColour(applied);
            // Stopped by the text drawn on it, or by the lightness from which that text moves.
            const isNearest =
              applied === secondary ||
              Math.abs(getContrast(palette['primary'], applied) - 4.5) < 0.1 ||
              Math.abs(lightness - limit) < 0.005;
            const isVivid = toPerceivedColour(secondary).chroma > 0.1;

            return !isNearest || (isVivid && chroma < 0.02);
          })
          .map(({ palette }) => `${secondary} with ${main} gives ${palette['primary-soft']}`);
      }),
    );

    expect(mistakes).toEqual([]);
  });

  it('uses a pale secondary colour as it is in the light theme', () => {
    const { light } = readPalettes({ main: '#1e6b52', secondary: '#e2f3ec' });

    expect(light['primary-soft']).toBe('#e2f3ec');
  });
});

describe('adjustments shown to the company', () => {
  const listPlaces = (brand: BrandColours): string[] =>
    colours.listAdjustments(brand).map(({ role, place }) => `${role} ${place}`);

  it('names the places where a colour changes', () => {
    expect(listPlaces({ main: '#ffe600', secondary: null })).toEqual(['main light', 'main paper']);
    expect(listPlaces({ main: '#0b1f3a', secondary: null })).toEqual(['main dark']);
    // The navy is readable on the bright yellow, which stays as it is behind it.
    expect(listPlaces({ main: '#0b1f3a', secondary: '#ffe600' })).toEqual([
      'main dark',
      'secondary dark',
    ]);
    expect(listPlaces({ main: '#0b1f3a', secondary: '#1a3353' })).toEqual([
      'main dark',
      'secondary light',
    ]);
  });

  it.each([
    // Kept for the links of that theme, but not for the text on the soft background.
    [{ main: '#8a8a8a', secondary: '#303030' }, 'main darkSoftText', 'main dark'],
    [{ main: '#e4002b', secondary: '#ffe600' }, 'main lightSoftText', 'main light'],
  ])('names the text on a soft background with %j', (brand, named, leftOut) => {
    expect(listPlaces(brand)).toContain(named);
    expect(listPlaces(brand)).not.toContain(leftOut);
  });

  it('leaves out the changes that cannot be seen', () => {
    // One step of grey too pale for the light background of the page, but not for the white paper.
    const brand = { main: '#757575', secondary: null };

    expect(colours.buildShades(brand).light.primary).not.toBe('#757575');
    expect(listPlaces(brand)).toEqual(['main lightSoftText', 'main dark']);
  });

  it('always has one theme to name, as no colour is readable on both cards', () => {
    const unchanged = [...buildGrid(51), ...GREYS].filter(
      (main) => listPlaces({ main, secondary: null }).length === 0,
    );

    expect(unchanged).toEqual([]);
  });

  it('gives the shades of three examples', () => {
    const examples = ['#ffe600', '#1e6b52', '#0b1f3a'].map((main) =>
      colours.buildShades({ main, secondary: null }),
    );

    expect(examples).toMatchInlineSnapshot(`
     [
       {
         "dark": {
           "onPrimarySoft": "#ffe600",
           "primary": "#ffe600",
           "primarySoft": "#322c00",
         },
         "light": {
           "onPrimarySoft": "#796c00",
           "primary": "#807200",
           "primarySoft": "#f1eed7",
         },
         "paper": {
           "accent": "#857700",
           "band": "#ffe600",
         },
       },
       {
         "dark": {
           "onPrimarySoft": "#58a185",
           "primary": "#499277",
           "primarySoft": "#003425",
         },
         "light": {
           "onPrimarySoft": "#1e6b52",
           "primary": "#1e6b52",
           "primarySoft": "#dbf4e9",
         },
         "paper": {
           "accent": "#1e6b52",
           "band": "#1e6b52",
         },
       },
       {
         "dark": {
           "onPrimarySoft": "#7b94b6",
           "primary": "#6d86a7",
           "primarySoft": "#172c48",
         },
         "light": {
           "onPrimarySoft": "#0b1f3a",
           "primary": "#0b1f3a",
           "primarySoft": "#e2eeff",
         },
         "paper": {
           "accent": "#0b1f3a",
           "band": "#0b1f3a",
         },
       },
     ]
    `);
  });
});
