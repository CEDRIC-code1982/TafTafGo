import { readDemoFile } from './companyDemo';

/**
 * Colours of the company space demo as a browser would resolve them from style.css, and the pairs
 * that must stay readable. The contrast is computed here, apart from the one of the demo itself.
 */
export type Theme = 'light' | 'dark';
export type Palette = Record<string, string>;

export const THEMES: Theme[] = ['light', 'dark'];

const TEXT_RATIO = 4.5;
const CONTROL_RATIO = 3;

/** Text, then what it is drawn on. */
const TEXT_PAIRS: [string, string][] = [
  ['ink', 'surface-app'],
  ['ink', 'surface-card'],
  ['ink-muted', 'surface-app'],
  ['ink-muted', 'surface-card'],
  ['primary', 'surface-app'],
  ['primary', 'surface-card'],
  ['on-primary', 'primary'],
  ['on-primary-soft', 'primary-soft'],
  ['danger', 'surface-card'],
  ['warning-ink-strong', 'warning-bg'],
  ['paper-ink', 'paper'],
  ['paper-ink-muted', 'paper'],
  ['paper-accent', 'paper'],
];

const CONTROL_PAIRS: [string, string][] = [
  // Outline of fields and of the select, which also sits on the page background.
  ['border-control', 'surface-card'],
  ['border-control', 'surface-app'],
  // Bars, filled buttons and focus outline, on every background they are drawn on.
  ['primary', 'surface-card'],
  ['primary', 'surface-app'],
  ['primary', 'warning-bg'],
];

const css = readDemoFile('style.css').replace(/\/\*[\s\S]*?\*\//g, '');
const DARK_START = '@media screen and (prefers-color-scheme: dark) {';
const lightCss = css.slice(0, css.indexOf(DARK_START));
const darkCss = css.slice(
  css.indexOf(DARK_START) + DARK_START.length,
  css.indexOf('\n}\n', css.indexOf(DARK_START)),
);

/** The variables set by the rules that apply to <html data-accent="…">, in source order. */
const readVariables = (source: string, accent: string): Palette => {
  const palette: Palette = {};
  for (const [, selectors = '', body = ''] of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const isApplied = selectors
      .split(',')
      .map((selector) => selector.trim())
      .some((selector) => selector === ':root' || selector === `[data-accent='${accent}']`);
    if (isApplied) {
      for (const [, name = '', value = ''] of body.matchAll(
        /--([\w-]+):\s*(#[0-9a-f]{6}|var\(--[\w-]+\));/g,
      )) {
        palette[name] = value;
      }
    }
  }

  return palette;
};

/** Follows var(--name). A name that nothing sets gives an empty value, which no pair accepts. */
const resolveValue = (value: string, palette: Palette): string => {
  const [, name] = /^var\(--([\w-]+)\)$/.exec(value) ?? [];

  return name === undefined ? value : resolveValue(palette[name] ?? '', palette);
};

/** `ownVariables` are those a script sets on <html> itself, with their two dashes. */
export type PaletteReader = (ownVariables?: [string, string][]) => Palette;

export const createPaletteReader = (accent: string, theme: Theme): PaletteReader => {
  const light = readVariables(lightCss, accent);
  const rules = theme === 'light' ? light : { ...light, ...readVariables(darkCss, accent) };

  return (ownVariables = []) => {
    const own = Object.fromEntries(ownVariables.map(([name, value]) => [name.slice(2), value]));
    const all = { ...rules, ...own };

    return Object.fromEntries(
      Object.entries(all).map(([name, value]) => [name, resolveValue(value, all)]),
    );
  };
};

const toLinearChannels = (hex: string): [number, number, number] => {
  const [red = NaN, green = NaN, blue = NaN] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

  return [red, green, blue];
};

const getLuminance = (hex: string): number => {
  const [red, green, blue] = toLinearChannels(hex);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const getContrast = (first = '', second = ''): number => {
  const luminances = [getLuminance(first), getLuminance(second)];

  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
};

const listUnreadable = (palette: Palette, pairs: [string, string][], minRatio: number): string[] =>
  pairs
    .map(([mark, background]) => ({
      pair: `${mark} on ${background}`,
      ratio: getContrast(palette[mark], palette[background]),
    }))
    // Written this way, a missing colour is refused too: its ratio is not a number.
    .filter(({ ratio }) => !(ratio >= minRatio))
    .map(({ pair, ratio }) => `${pair}: ${ratio.toFixed(2)}`);

export const listUnreadableTexts = (palette: Palette): string[] =>
  listUnreadable(palette, TEXT_PAIRS, TEXT_RATIO);

export const listUnreadableControls = (palette: Palette): string[] =>
  listUnreadable(palette, CONTROL_PAIRS, CONTROL_RATIO);

export interface PerceivedColour {
  lightness: number;
  chroma: number;
  /** In degrees, from 0 to 360. Without meaning when the chroma is close to 0. */
  hue: number;
}

/** OKLCH, through the XYZ matrices of CSS Color 4 rather than the shortcut used by the demo. */
export const toPerceivedColour = (hex: string): PerceivedColour => {
  const [red, green, blue] = toLinearChannels(hex);
  const x = 0.4123907993 * red + 0.3575843394 * green + 0.1804807884 * blue;
  const y = 0.2126390059 * red + 0.7151686788 * green + 0.0721923154 * blue;
  const z = 0.0193308187 * red + 0.1191947798 * green + 0.9505321522 * blue;
  const l = Math.cbrt(0.819022438 * x + 0.3619062601 * y - 0.1288737815 * z);
  const m = Math.cbrt(0.0329836539 * x + 0.9292868616 * y + 0.0361446664 * z);
  const s = Math.cbrt(0.0481771893 * x + 0.2642395317 * y + 0.6335478285 * z);
  const a = 1.9779985324 * l - 2.428592242 * m + 0.4505937096 * s;
  const b = 0.0259040425 * l + 0.7827717125 * m - 0.8086757549 * s;

  return {
    lightness: 0.2104542683 * l + 0.793617773 * m - 0.0040720431 * s,
    chroma: Math.hypot(a, b),
    hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
  };
};
