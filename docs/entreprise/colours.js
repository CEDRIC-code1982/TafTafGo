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

  /** About the contrast of --border on the default card, in both themes: a thin line, not a control. */
  const BORDER_RATIO = 1.3;

  /**
   * The fixed colours of each theme, repeated from style.css: the tests measure the contrast on the
   * colours of that file, and fail if one of them changes there only. `page` and `banner` never
   * change, `card` is replaced by the background the company gives to its sections. `inks` are drawn
   * on the sections. A main colour that is readable on `page` is readable under `onPrimary` too,
   * which is the same colour as the dark page, and a lighter one than the light page.
   *
   * `extreme` is the lightness, from 0 (black) to 1 (white), at which any colour is readable there.
   * A soft background is never pushed beyond `soft.limit`: the text on it moves instead. Without a
   * secondary colour, it is a tint of the main one, close to those of the ready-made accents.
   */
  const LIGHT_THEME = {
    extreme: 0,
    page: '#f7f7fb',
    card: '#ffffff',
    banner: '#fff4d6',
    border: '#dcdcea',
    onPrimary: '#ffffff',
    inks: [
      { colour: '#16163a', ratio: TEXT_RATIO },
      { colour: '#5a5a7a', ratio: TEXT_RATIO },
      { colour: '#c62d2d', ratio: TEXT_RATIO },
      { colour: '#6e6e8e', ratio: CONTROL_RATIO },
    ],
    soft: { limit: 0.92, tintLightness: 0.945, tintChroma: 0.03 },
  };
  const DARK_THEME = {
    extreme: 1,
    page: '#0f0f24',
    card: '#1a1a36',
    banner: '#3a2f10',
    border: '#2e2e52',
    onPrimary: '#0f0f24',
    inks: [
      { colour: '#f3f3ff', ratio: TEXT_RATIO },
      { colour: '#b4b4d4', ratio: TEXT_RATIO },
      { colour: '#ff8a80', ratio: TEXT_RATIO },
      { colour: '#8a8aae', ratio: CONTROL_RATIO },
    ],
    soft: { limit: 0.32, tintLightness: 0.29, tintChroma: 0.075 },
  };
  const PAPER = { extreme: 0, backgrounds: [{ colour: '#ffffff', ratio: TEXT_RATIO }] };
  /** The label of a filled button is one of these, the same in both themes as its background is. */
  const BUTTON_LABELS = [LIGHT_THEME.onPrimary, DARK_THEME.onPrimary];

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

  /** `others` are what the colour is drawn on, or what is drawn on it, each with its ratio. */
  const isReadableWith = (colour, others) =>
    others.every((other) => getContrast(colour, other.colour) >= other.ratio);

  const findReadableShade = (colour, { extreme, backgrounds }) =>
    findNearestShade(colour, extreme, (shade) => isReadableWith(shade, backgrounds));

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

  /** The background of the sections moves away from the inks, which are the same for every company. */
  const findSurface = (surface, { extreme, card, inks }) =>
    surface === null
      ? card
      : findNearestShade(surface, 1 - extreme, (shade) => isReadableWith(shade, inks));

  /** The thin lines of the sections. The usual ones are kept wherever they can still be seen. */
  const findBorder = (appliedSurface, { extreme, card, border }) => {
    const isVisible = (shade) => getContrast(shade, appliedSurface) >= BORDER_RATIO;

    return appliedSurface === card || isVisible(border)
      ? border
      : findNearestShade(appliedSurface, extreme, isVisible);
  };

  const findButtonLabel = (fill) =>
    BUTTON_LABELS.find((label) => getContrast(fill, label) >= TEXT_RATIO);

  const getDistance = (first, second) => {
    const [p, q] = [toOklab(first), toOklab(second)];

    return Math.hypot(p.lightness - q.lightness, p.a - q.a, p.b - q.b);
  };

  /**
   * The exact colour, save for the few of medium lightness on which neither label is readable: a
   * darker or a lighter shade then takes the place, whichever is the nearest.
   */
  const findButtonFill = (colour) => {
    const isAccepted = (shade) => findButtonLabel(shade) !== undefined;
    const [darker, lighter] = [0, 1].map((limit) => findNearestShade(colour, limit, isAccepted));

    return getDistance(colour, darker) <= getDistance(colour, lighter) ? darker : lighter;
  };

  /** Without a colour of their own, the buttons follow the main one. */
  const buildButtonShades = (colour, primary, { extreme, onPrimary }, backgrounds) => {
    if (colour === null) {
      return {
        button: primary,
        onButton: onPrimary,
        buttonBorder: primary,
        buttonOutline: primary,
      };
    }

    const button = findButtonFill(colour);

    return {
      button,
      onButton: findButtonLabel(button),
      // Of the fill itself, unless the shape of the button would be lost on what is behind it.
      buttonBorder: findReadableShade(button, {
        extreme,
        backgrounds: backgrounds.map((b) => ({ ...b, ratio: CONTROL_RATIO })),
      }),
      buttonOutline: findReadableShade(colour, { extreme, backgrounds }),
    };
  };

  /** The sections come first: everything else is drawn on the background they really get. */
  const buildThemeShades = (brand, theme) => {
    const { extreme } = theme;
    const surface = findSurface(brand.surface, theme);
    // The banner only gets the focus outline: its own button keeps the colours of the warning.
    const buttonBackgrounds = [
      { colour: theme.page, ratio: TEXT_RATIO },
      { colour: surface, ratio: TEXT_RATIO },
    ];
    const backgrounds = [...buttonBackgrounds, { colour: theme.banner, ratio: CONTROL_RATIO }];
    const primary = findReadableShade(brand.main, { extreme, backgrounds });
    const primarySoft = findSoftBackground(brand, primary, theme);
    const onPrimarySoft = findReadableShade(brand.main, {
      extreme,
      backgrounds: [...backgrounds, { colour: primarySoft, ratio: TEXT_RATIO }],
    });

    return {
      surface,
      border: findBorder(surface, theme),
      primary,
      primarySoft,
      onPrimarySoft,
      ...buildButtonShades(brand.button, primary, theme, buttonBackgrounds),
    };
  };

  /**
   * `brand` is { main, secondary, surface, button }: all but the main colour can be `null`. The band
   * of the poster is only a decoration: it takes the exact colour, readable or not.
   */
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
    const listThemeVariables = (theme, shades) => [
      [`--brand-${theme}-surface`, shades.surface],
      [`--brand-${theme}-border`, shades.border],
      [`--brand-${theme}-primary`, shades.primary],
      [`--brand-${theme}-primary-soft`, shades.primarySoft],
      [`--brand-${theme}-on-primary-soft`, shades.onPrimarySoft],
      [`--brand-${theme}-button`, shades.button],
      [`--brand-${theme}-on-button`, shades.onButton],
      [`--brand-${theme}-button-border`, shades.buttonBorder],
      [`--brand-${theme}-button-outline`, shades.buttonOutline],
    ];

    return [
      ...listThemeVariables('light', light),
      ...listThemeVariables('dark', dark),
      ['--brand-paper-accent', paper.accent],
      ['--brand-paper-band', paper.band],
    ];
  };

  const areVisiblyDifferent = (first, second) => getDistance(first, second) > VISIBLE_DISTANCE;

  /**
   * Where an entered colour is not applied as it is, by more than the eye can miss. The text on a
   * soft background takes a close shade of its own: it is only named in a theme that would otherwise
   * seem to use the exact colour everywhere, as one more line per theme would hide the main ones.
   * The fill of the buttons is the same in both themes, and their border is only named when it
   * differs from that fill.
   */
  const listAdjustments = (brand) => {
    const { light, dark, paper } = buildShades(brand);
    const pickThemeUse = (place, softTextPlace, { primary, onPrimarySoft }) =>
      areVisiblyDifferent(brand.main, primary)
        ? { role: 'main', place, applied: primary }
        : { role: 'main', place: softTextPlace, applied: onPrimarySoft };
    const listBorderUses = (place, { button, buttonBorder }) =>
      buttonBorder === button ? [] : [{ role: 'button', place, applied: buttonBorder }];
    const uses = [
      pickThemeUse('light', 'lightSoftText', light),
      pickThemeUse('dark', 'darkSoftText', dark),
      { role: 'main', place: 'paper', applied: paper.accent },
      { role: 'secondary', place: 'light', applied: light.primarySoft },
      { role: 'secondary', place: 'dark', applied: dark.primarySoft },
      { role: 'surface', place: 'light', applied: light.surface },
      { role: 'surface', place: 'dark', applied: dark.surface },
      { role: 'button', place: 'fill', applied: light.button },
      ...listBorderUses('lightBorder', light),
      { role: 'button', place: 'lightOutline', applied: light.buttonOutline },
      ...listBorderUses('darkBorder', dark),
      { role: 'button', place: 'darkOutline', applied: dark.buttonOutline },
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
