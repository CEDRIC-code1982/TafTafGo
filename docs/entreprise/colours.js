/**
 * Colours of the company's graphic charter: reads their codes and finds, for each theme and for the
 * poster, the nearest shade that stays readable. Pure functions, without DOM, storage or clock.
 */
(() => {
  'use strict';

  const demo = (globalThis.CompanyDemo ??= {});

  const TEXT_RATIO = 4.5;
  const CONTROL_RATIO = 3;
  /** Halvings of a lightness range: finer than what 8-bit colours can tell apart. */
  const SEARCH_STEPS = 12;
  /** Rounding noise allowed around the sRGB range, before the channels are clamped. */
  const GAMUT_TOLERANCE = 0.0001;
  /** Distance in OKLab from which two flat colours are commonly seen as different. */
  const VISIBLE_DISTANCE = 0.02;

  /**
   * What the main colour is drawn on, repeated from style.css: the tests measure the contrast on the
   * colours of that file, and fail if one of them changes there only. The text of a filled
   * button needs no entry: it has the colour of one of these backgrounds, at the same ratio.
   *
   * `extreme` is the lightness, from 0 (black) to 1 (white), at which any colour is readable there.
   * A soft background is never pushed beyond `soft.limit`: the text on it moves instead. Without a
   * secondary colour, it is a tint of the main one, close to those of the ready-made accents.
   */
  const LIGHT_THEME = {
    extreme: 0,
    backgrounds: [
      { colour: '#f7f7fb', ratio: TEXT_RATIO },
      { colour: '#ffffff', ratio: TEXT_RATIO },
      { colour: '#fff4d6', ratio: CONTROL_RATIO },
    ],
    soft: { limit: 0.92, tintLightness: 0.945, tintChroma: 0.03 },
  };
  const DARK_THEME = {
    extreme: 1,
    backgrounds: [
      { colour: '#0f0f24', ratio: TEXT_RATIO },
      { colour: '#1a1a36', ratio: TEXT_RATIO },
      { colour: '#3a2f10', ratio: CONTROL_RATIO },
    ],
    soft: { limit: 0.32, tintLightness: 0.29, tintChroma: 0.075 },
  };
  const PAPER = { extreme: 0, backgrounds: [{ colour: '#ffffff', ratio: TEXT_RATIO }] };

  /** The only form that is stored, and the only one that reaches a style. */
  const isColour = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);

  /** Gives #rrggbb, or `null` for anything but 3 or 6 hexadecimal digits, with or without the #. */
  const parseCode = (text) => {
    const [, digits] = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text.trim().toLowerCase()) ?? [];
    if (digits === undefined) {
      return null;
    }

    return digits.length === 3 ? `#${digits.replace(/./g, '$&$&')}` : `#${digits}`;
  };

  /** As graphic charters write it. */
  const formatCode = (colour) => colour.toUpperCase();

  const toLinearChannels = (colour) =>
    [1, 3, 5]
      .map((i) => parseInt(colour.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

  const toHexChannel = (linearValue) => {
    const c = Math.min(1, Math.max(0, linearValue));
    const encoded = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

    return Math.round(encoded * 255)
      .toString(16)
      .padStart(2, '0');
  };

  /** Contrast ratio of WCAG 2, from 1 to 21. */
  const getContrast = (first, second) => {
    const [dark, light] = [first, second]
      .map(toLinearChannels)
      .map(([red, green, blue]) => 0.2126 * red + 0.7152 * green + 0.0722 * blue)
      .sort((a, b) => a - b);

    return (light + 0.05) / (dark + 0.05);
  };

  /**
   * OKLab (Björn Ottosson, 2020): moving `lightness` alone keeps the hue the eye sees, which the
   * lightness of HSL does not. The direction of (a, b) is the hue, its length the chroma.
   */
  const toOklab = (colour) => {
    const [red, green, blue] = toLinearChannels(colour);
    const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
    const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
    const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);

    return {
      lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    };
  };

  const toLinearRgb = ({ lightness, a, b }) => {
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  };

  const isInGamut = (channels) =>
    channels.every((c) => c >= -GAMUT_TOLERANCE && c <= 1 + GAMUT_TOLERANCE);

  /** A shade no screen can show loses just enough chroma to exist, and keeps its hue. */
  const toHex = ({ lightness, a, b }) => {
    const mixChannels = (share) => toLinearRgb({ lightness, a: a * share, b: b * share });
    let channels = mixChannels(1);
    if (!isInGamut(channels)) {
      let tooVivid = 1;
      let shown = 0;
      for (let i = 0; i < SEARCH_STEPS; i += 1) {
        const share = (tooVivid + shown) / 2;
        if (isInGamut(mixChannels(share))) {
          shown = share;
        } else {
          tooVivid = share;
        }
      }
      channels = mixChannels(shown);
    }

    return `#${channels.map(toHexChannel).join('')}`;
  };

  /**
   * The colour itself when it is accepted, or else its nearest accepted shade on the way to the
   * lightness `limit`, which is the answer when nothing before it is accepted. Each candidate is
   * tested once rounded to 8 bits, as it will be shown.
   */
  const findNearestShade = (colour, limit, isAccepted) => {
    if (isAccepted(colour)) {
      return colour;
    }

    const source = toOklab(colour);
    let refusedLightness = source.lightness;
    let acceptedLightness = limit;
    let shade = toHex({ ...source, lightness: limit });
    for (let i = 0; i < SEARCH_STEPS; i += 1) {
      const lightness = (refusedLightness + acceptedLightness) / 2;
      const candidate = toHex({ ...source, lightness });
      if (isAccepted(candidate)) {
        acceptedLightness = lightness;
        shade = candidate;
      } else {
        refusedLightness = lightness;
      }
    }

    return shade;
  };

  const findReadableShade = (colour, { extreme, backgrounds }) =>
    findNearestShade(colour, extreme, (shade) =>
      backgrounds.every((b) => getContrast(shade, b.colour) >= b.ratio),
    );

  const buildTint = (colour, { tintLightness, tintChroma }) => {
    const { a, b } = toOklab(colour);
    const share = tintChroma / Math.max(Math.hypot(a, b), tintChroma);

    return toHex({ lightness: tintLightness, a: a * share, b: b * share });
  };

  const findSoftBackground = ({ main, secondary }, primary, { extreme, soft }) => {
    if (secondary === null) {
      return buildTint(main, soft);
    }

    const { lightness } = toOklab(secondary);
    const isSoft = extreme === 0 ? lightness >= soft.limit : lightness <= soft.limit;

    return isSoft
      ? secondary
      : findNearestShade(
          secondary,
          soft.limit,
          (shade) => getContrast(primary, shade) >= TEXT_RATIO,
        );
  };

  const buildThemeShades = (brand, theme) => {
    const primary = findReadableShade(brand.main, theme);
    const primarySoft = findSoftBackground(brand, primary, theme);
    const onPrimarySoft = findReadableShade(brand.main, {
      extreme: theme.extreme,
      backgrounds: [...theme.backgrounds, { colour: primarySoft, ratio: TEXT_RATIO }],
    });

    return { primary, primarySoft, onPrimarySoft };
  };

  /** The band of the poster is only a decoration: it takes the exact colour, readable or not. */
  const buildShades = (brand) => ({
    light: buildThemeShades(brand, LIGHT_THEME),
    dark: buildThemeShades(brand, DARK_THEME),
    paper: {
      accent: findReadableShade(brand.main, PAPER),
      band: brand.secondary ?? brand.main,
    },
  });

  /** Custom properties of <html>, that style.css reads under [data-accent='CUSTOM'] only. */
  const listVariables = (brand) => {
    const { light, dark, paper } = buildShades(brand);

    return [
      ['--brand-light-primary', light.primary],
      ['--brand-light-primary-soft', light.primarySoft],
      ['--brand-light-on-primary-soft', light.onPrimarySoft],
      ['--brand-dark-primary', dark.primary],
      ['--brand-dark-primary-soft', dark.primarySoft],
      ['--brand-dark-on-primary-soft', dark.onPrimarySoft],
      ['--brand-paper-accent', paper.accent],
      ['--brand-paper-band', paper.band],
    ];
  };

  const areVisiblyDifferent = (first, second) => {
    const [p, q] = [toOklab(first), toOklab(second)];

    return Math.hypot(p.lightness - q.lightness, p.a - q.a, p.b - q.b) > VISIBLE_DISTANCE;
  };

  /**
   * Where an entered colour is not applied as it is, by more than the eye can miss. The text on a
   * soft background takes a close shade of its own: it is only named in a theme that would otherwise
   * seem to use the exact colour everywhere, as one more line per theme would hide the main ones.
   */
  const listAdjustments = (brand) => {
    const { light, dark, paper } = buildShades(brand);
    const pickThemeUse = (place, softTextPlace, { primary, onPrimarySoft }) =>
      areVisiblyDifferent(brand.main, primary)
        ? { role: 'main', place, applied: primary }
        : { role: 'main', place: softTextPlace, applied: onPrimarySoft };
    const uses = [
      pickThemeUse('light', 'lightSoftText', light),
      pickThemeUse('dark', 'darkSoftText', dark),
      { role: 'main', place: 'paper', applied: paper.accent },
      { role: 'secondary', place: 'light', applied: light.primarySoft },
      { role: 'secondary', place: 'dark', applied: dark.primarySoft },
    ];

    return uses
      .filter(({ role }) => brand[role] !== null)
      .map((use) => ({ ...use, entered: brand[use.role] }))
      .filter(({ entered, applied }) => areVisiblyDifferent(entered, applied));
  };

  demo.colours = {
    buildShades,
    formatCode,
    isColour,
    listAdjustments,
    listVariables,
    parseCode,
  };
})();
