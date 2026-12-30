/// <reference types="node" />
import { createHash } from 'node:crypto';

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

interface CharterColours extends BrandColours {
  surface: string | null;
  button: string | null;
}

/** The colours that are left out are those the company has not chosen. */
const fillBrand = (brand: Partial<CharterColours> & { main: string }): CharterColours => ({
  secondary: null,
  surface: null,
  button: null,
  ...brand,
});

const readPalettes = (
  brand: Partial<CharterColours> & { main: string },
): { light: Palette; dark: Palette } => {
  const variables = colours.listVariables(fillBrand(brand));

  return { light: readLightPalette(variables), dark: readDarkPalette(variables) };
};

/** What the buttons draw, on the page or on a section: mark, background, least contrast. */
const BUTTON_PAIRS: [string, string, number][] = [
  ['on-button', 'button', 4.5],
  ['button-outline', 'surface-app', 4.5],
  ['button-outline', 'surface-card', 4.5],
  ['button-border', 'surface-app', 3],
  ['button-border', 'surface-card', 3],
];

/** A missing colour is refused too: its contrast is not a number. */
const listUnreadableButtons = (palette: Palette): string[] =>
  BUTTON_PAIRS.filter(
    ([mark, background, ratio]) => !(getContrast(palette[mark], palette[background]) >= ratio),
  ).map(([mark, background]) => `${mark} on ${background}`);

const listProblems = (brand: Partial<CharterColours> & { main: string }): string[] => {
  const { light, dark } = readPalettes(brand);

  return [light, dark]
    .flatMap((palette) => [
      ...listUnreadableTexts(palette),
      ...listUnreadableControls(palette),
      ...listUnreadableButtons(palette),
    ])
    .map((problem) => `${JSON.stringify(brand)}: ${problem}`);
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

describe('a charter without the two backgrounds', () => {
  const FIRST_NAMES = [
    '--brand-light-primary',
    '--brand-light-primary-soft',
    '--brand-light-on-primary-soft',
    '--brand-dark-primary',
    '--brand-dark-primary-soft',
    '--brand-dark-on-primary-soft',
    '--brand-paper-accent',
    '--brand-paper-band',
  ];

  it('gives the same shades as before they could be chosen', () => {
    const hash = createHash('sha256');
    for (const main of [...buildGrid(51), ...GREYS, ...NEAR_EXTREMES]) {
      for (const secondary of [null, ...SECONDARY_COLOURS]) {
        const brand = { main, secondary, surface: null, button: null };
        const variables = new Map(colours.listVariables(brand));
        hash.update(FIRST_NAMES.map((name) => variables.get(name)).join());
        hash.update(
          colours
            .listAdjustments(brand)
            .map(({ role, place, entered, applied }) => [role, place, entered, applied].join())
            .join(),
        );
      }
    }

    expect(hash.digest('hex')).toMatchInlineSnapshot(
      `"bce1681661fe512ef646bd8c8eca3e5b727de4d0e619b76a19a2b4bbf9e72c01"`,
    );
  });
});

describe('sections and buttons in the colours of the charter', () => {
  /** Greys, near extremes, saturated hues, pastels and dark shades. */
  const MIXED_COLOURS = [
    '#000000',
    '#010108',
    '#555555',
    '#808080',
    '#fffff0',
    '#ffffff',
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#ffff00',
    '#00ffff',
    '#ff00ff',
    '#ff8800',
    '#1e6b52',
    '#ffe4cc',
    '#0b1f3a',
  ];
  const WIDE_COLOURS = [...buildGrid(51), ...GREYS, ...NEAR_EXTREMES];
  const DEFAULT_PALETTES = readPalettes({ main: '#3b37d6' });
  /** The lightest and the darkest colours a label can have, whatever the theme. */
  const LABELS = [
    DEFAULT_PALETTES.light['on-primary'] ?? '',
    DEFAULT_PALETTES.dark['on-primary'] ?? '',
  ];

  /** The fixed colours drawn on a section, on it: 1 or more when all of them are readable. */
  const getInkMargin = (surface: string, palette: Palette): number =>
    Math.min(
      getContrast(palette['ink'], surface) / 4.5,
      getContrast(palette['ink-muted'], surface) / 4.5,
      getContrast(palette['danger'], surface) / 4.5,
      getContrast(palette['border-control'], surface) / 3,
    );

  /** A colour on the page and on a section, compared to the least that is asked. */
  const getPageMargin = (colour: string, palette: Palette, ratio: number): number =>
    Math.min(
      getContrast(colour, palette['surface-app']),
      getContrast(colour, palette['surface-card']),
    ) / ratio;

  it('keep every pair readable on a grid of sections, buttons and main colours', () => {
    const problems = MIXED_COLOURS.flatMap((surface) =>
      MIXED_COLOURS.flatMap((button) =>
        MIXED_COLOURS.flatMap((main) => listProblems({ main, surface, button })),
      ),
    );

    expect(problems).toEqual([]);
  });

  it('keep every pair readable with the four colours together', () => {
    const problems = MIXED_COLOURS.flatMap((surface) =>
      MIXED_COLOURS.flatMap((main) =>
        SECONDARY_COLOURS.flatMap((secondary) =>
          listProblems({ main, secondary, surface, button: secondary }),
        ),
      ),
    );

    expect(problems).toEqual([]);
  });

  it('keep every pair readable when all the colours are the same', () => {
    const problems = WIDE_COLOURS.flatMap((colour) =>
      listProblems({ main: colour, secondary: colour, surface: colour, button: colour }),
    );

    expect(problems).toEqual([]);
  });

  it('give the exact colour to the sections, or the first shade on which all is readable', () => {
    const mistakes: string[] = [];
    let keptCount = 0;
    for (const surface of WIDE_COLOURS) {
      const { light, dark } = readPalettes({ main: '#3b37d6', surface });
      for (const palette of [light, dark]) {
        const applied = palette['surface-card'] ?? '';
        const isReadable = getInkMargin(surface, palette) >= 1;
        keptCount += isReadable ? 1 : 0;
        const margin = getInkMargin(applied, palette);
        if (isReadable ? applied !== surface : !(margin >= 1 && margin < 1.03)) {
          mistakes.push(`${surface} gives ${applied}`);
        }
      }
    }

    expect(mistakes).toEqual([]);
    expect(keptCount).toBeGreaterThan(20);
  });

  it('keep the hue of the buttons, in their fill, their border and their outline', () => {
    const shifts = WIDE_COLOURS.flatMap((button) => {
      const entered = toPerceivedColour(button);
      const { light, dark } = readPalettes({ main: '#3b37d6', button });

      return [light, dark]
        .flatMap((palette) => [
          palette['button'],
          palette['button-border'],
          palette['button-outline'],
        ])
        .filter((applied = '') => {
          const shade = toPerceivedColour(applied);

          return (
            entered.chroma > 0.02 && shade.chroma > 0.02 && getHueGap(entered.hue, shade.hue) > 6
          );
        })
        .map((applied) => `${button} gives ${applied}`);
    });

    expect(shifts).toEqual([]);
  });

  it('keep the hue of the sections, and thin lines that can be seen on them', () => {
    const mistakes = WIDE_COLOURS.flatMap((surface) => {
      const entered = toPerceivedColour(surface);
      const { light, dark } = readPalettes({ main: '#3b37d6', surface });

      return [
        { palette: light, initial: DEFAULT_PALETTES.light },
        { palette: dark, initial: DEFAULT_PALETTES.dark },
      ]
        .filter(({ palette, initial }) => {
          const applied = toPerceivedColour(palette['surface-card'] ?? '');
          const isTinted = entered.chroma > 0.02 && applied.chroma > 0.02;
          const isShifted = isTinted && getHueGap(entered.hue, applied.hue) > 6;
          const usualContrast = getContrast(initial['border'], initial['surface-card']);
          const contrast = getContrast(palette['border'], palette['surface-card']);

          return isShifted || !(contrast >= Math.min(1.3, usualContrast));
        })
        .map(({ palette }) => `${surface}: ${palette['surface-card']}, ${palette['border']}`);
    });

    expect(mistakes).toEqual([]);
  });

  it('fill the buttons with the exact colour in both themes, unless no label is readable', () => {
    const mistakes: string[] = [];
    let adjustedCount = 0;
    for (const button of WIDE_COLOURS) {
      const { light, dark } = readPalettes({ main: '#3b37d6', button });
      const getLabelContrast = (fill: string): number =>
        Math.max(...LABELS.map((label) => getContrast(label, fill)));
      const isReadable = getLabelContrast(button) >= 4.5;
      adjustedCount += isReadable ? 0 : 1;
      for (const palette of [light, dark]) {
        const applied = palette['button'] ?? '';
        const isExpected = isReadable
          ? applied === button
          : applied !== button && getLabelContrast(applied) < 4.6;
        if (!isExpected || !LABELS.includes(palette['on-button'] ?? '')) {
          mistakes.push(`${button} gives ${applied}`);
        }
      }
    }

    expect(mistakes).toEqual([]);
    expect(adjustedCount).toBeGreaterThan(0);
  });

  it('move the border and the outline of the buttons only where they would be lost', () => {
    const mistakes = [null, '#000000', '#808080', '#ffffff', '#ff8800'].flatMap((surface) =>
      WIDE_COLOURS.flatMap((button) => {
        const { light, dark } = readPalettes({ main: '#3b37d6', surface, button });

        return [light, dark]
          .flatMap((palette) => [
            { name: 'button-border', source: palette['button'] ?? '', ratio: 3, palette },
            { name: 'button-outline', source: button, ratio: 4.5, palette },
          ])
          .filter(({ name, source, ratio, palette }) => {
            const applied = palette[name] ?? '';

            return getPageMargin(source, palette, ratio) >= 1
              ? applied !== source
              : !(getPageMargin(applied, palette, ratio) < 1.05);
          })
          .map(({ name, palette }) => `${name} of ${button} on ${surface}: ${palette[name]}`);
      }),
    );

    expect(mistakes).toEqual([]);
  });

  it('change neither the page, nor the banner, nor the poster', () => {
    const FIXED_NAMES = ['surface-app', 'warning-bg', 'paper', 'paper-accent', 'paper-band'];
    const pickFixed = (palette: Palette) => FIXED_NAMES.map((name) => palette[name]);
    const main = '#e4002b';
    const initial = readPalettes({ main });

    for (const colour of MIXED_COLOURS) {
      const { light, dark } = readPalettes({ main, surface: colour, button: colour });

      expect(pickFixed(light)).toEqual(pickFixed(initial.light));
      expect(pickFixed(dark)).toEqual(pickFixed(initial.dark));
    }
  });

  it('move the main colour when the section behind it asks for it', () => {
    // Readable on the usual white card and on the page, but not on this pale section.
    const { light } = readPalettes({ main: '#5f5bd8', surface: '#e7e7ff' });

    expect(readPalettes({ main: '#5f5bd8' }).light['primary']).toBe('#5f5bd8');
    expect(light['surface-card']).toBe('#e7e7ff');
    expect(light['primary']).not.toBe('#5f5bd8');
  });

  it('leave the buttons to the main colour when they have none', () => {
    for (const main of MIXED_COLOURS) {
      for (const surface of [null, ...MIXED_COLOURS]) {
        const { light, dark } = readPalettes({ main, surface });
        for (const palette of [light, dark]) {
          expect([
            palette['button'],
            palette['on-button'],
            palette['button-border'],
            palette['button-outline'],
          ]).toEqual([
            palette['primary'],
            palette['on-primary'],
            palette['primary'],
            palette['primary'],
          ]);
        }
      }
    }
  });
});

describe('adjustments shown to the company', () => {
  const listPlaces = (brand: Partial<CharterColours> & { main: string }): string[] =>
    colours.listAdjustments(fillBrand(brand)).map(({ role, place }) => `${role} ${place}`);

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

    expect(colours.buildShades(fillBrand(brand)).light.primary).not.toBe('#757575');
    expect(listPlaces(brand)).toEqual(['main lightSoftText', 'main dark']);
  });

  it('names the sections and the buttons that change, and only them', () => {
    const main = '#1e6b52';

    expect(listPlaces({ main, surface: '#fff0e0' })).toEqual(['main dark', 'surface dark']);
    expect(listPlaces({ main, surface: '#001a10' })).toEqual(['main dark', 'surface light']);
    // Too pale for the light theme: its fill is kept, its shape gets a border.
    expect(listPlaces({ main, button: '#ffe600' })).toEqual([
      'main dark',
      'button lightBorder',
      'button lightOutline',
    ]);
    expect(listPlaces({ main, button: '#0b1f3a' })).toEqual([
      'main dark',
      'button darkBorder',
      'button darkOutline',
    ]);
  });

  it('gives the entered and the applied colour of a section and of a button', () => {
    const brand = fillBrand({ main: '#1e6b52', surface: '#ff8800', button: '#ffe600' });
    const { light, dark } = readPalettes(brand);
    const uses = colours
      .listAdjustments(brand)
      .filter(({ entered }) => entered !== brand.main)
      .map(({ entered, applied }) => [entered, applied]);

    expect(uses).toEqual([
      ['#ff8800', light['surface-card']],
      ['#ff8800', dark['surface-card']],
      ['#ffe600', light['button-border']],
      ['#ffe600', light['button-outline']],
    ]);
  });

  it('always has one theme to name, as no colour is readable on both cards', () => {
    const unchanged = [...buildGrid(51), ...GREYS].filter(
      (main) => listPlaces({ main, secondary: null }).length === 0,
    );

    expect(unchanged).toEqual([]);
  });

  it('gives the shades of three examples', () => {
    const examples = ['#ffe600', '#1e6b52', '#0b1f3a'].map((main) =>
      colours.buildShades(fillBrand({ main })),
    );

    expect(examples).toMatchInlineSnapshot(`
     [
       {
         "dark": {
           "border": "#2e2e52",
           "button": "#ffe600",
           "buttonBorder": "#ffe600",
           "buttonOutline": "#ffe600",
           "onButton": "#0f0f24",
           "onPrimarySoft": "#ffe600",
           "primary": "#ffe600",
           "primarySoft": "#322c00",
           "surface": "#1a1a36",
         },
         "light": {
           "border": "#dcdcea",
           "button": "#807200",
           "buttonBorder": "#807200",
           "buttonOutline": "#807200",
           "onButton": "#ffffff",
           "onPrimarySoft": "#796c00",
           "primary": "#807200",
           "primarySoft": "#f1eed7",
           "surface": "#ffffff",
         },
         "paper": {
           "accent": "#857700",
           "band": "#ffe600",
         },
       },
       {
         "dark": {
           "border": "#2e2e52",
           "button": "#499277",
           "buttonBorder": "#499277",
           "buttonOutline": "#499277",
           "onButton": "#0f0f24",
           "onPrimarySoft": "#58a185",
           "primary": "#499277",
           "primarySoft": "#003425",
           "surface": "#1a1a36",
         },
         "light": {
           "border": "#dcdcea",
           "button": "#1e6b52",
           "buttonBorder": "#1e6b52",
           "buttonOutline": "#1e6b52",
           "onButton": "#ffffff",
           "onPrimarySoft": "#1e6b52",
           "primary": "#1e6b52",
           "primarySoft": "#dbf4e9",
           "surface": "#ffffff",
         },
         "paper": {
           "accent": "#1e6b52",
           "band": "#1e6b52",
         },
       },
       {
         "dark": {
           "border": "#2e2e52",
           "button": "#6d86a7",
           "buttonBorder": "#6d86a7",
           "buttonOutline": "#6d86a7",
           "onButton": "#0f0f24",
           "onPrimarySoft": "#7b94b6",
           "primary": "#6d86a7",
           "primarySoft": "#172c48",
           "surface": "#1a1a36",
         },
         "light": {
           "border": "#dcdcea",
           "button": "#0b1f3a",
           "buttonBorder": "#0b1f3a",
           "buttonOutline": "#0b1f3a",
           "onButton": "#ffffff",
           "onPrimarySoft": "#0b1f3a",
           "primary": "#0b1f3a",
           "primarySoft": "#e2eeff",
           "surface": "#ffffff",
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
