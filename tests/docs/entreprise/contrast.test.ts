/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { readDemoFile } from '../../utils/companyDemo';

type Theme = 'light' | 'dark';
type Palette = Record<string, string>;

const ACCENTS = ['INDIGO', 'FOREST', 'OCEAN', 'BURGUNDY'];
const THEMES: Theme[] = ['light', 'dark'];
const TEXT_RATIO = 4.5;
const CONTROL_RATIO = 3;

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
      for (const [, name = '', value = ''] of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)) {
        palette[name] = value;
      }
    }
  }

  return palette;
};

const getPalette = (accent: string, theme: Theme): Palette => {
  const light = readVariables(lightCss, accent);

  return theme === 'light' ? light : { ...light, ...readVariables(darkCss, accent) };
};

const getLuminance = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const getContrast = (first = '', second = ''): number => {
  const [light = 0, dark = 0] = [getLuminance(first), getLuminance(second)].sort((a, b) => b - a);

  return (light + 0.05) / (dark + 0.05);
};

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

const CASES = ACCENTS.flatMap((accent) => THEMES.map((theme) => ({ accent, theme })));

describe('contrast of the company space demo', () => {
  it.each(CASES)('keeps text at 4.5:1 or more with $accent in $theme', ({ accent, theme }) => {
    const palette = getPalette(accent, theme);
    const tooPale = TEXT_PAIRS.map(([text, background]) => ({
      pair: `${text} on ${background}`,
      ratio: getContrast(palette[text], palette[background]),
    })).filter(({ ratio }) => !(ratio >= TEXT_RATIO));

    expect(tooPale).toEqual([]);
  });

  it.each(CASES)('keeps controls at 3:1 or more with $accent in $theme', ({ accent, theme }) => {
    const palette = getPalette(accent, theme);
    const tooPale = CONTROL_PAIRS.map(([mark, background]) => ({
      pair: `${mark} on ${background}`,
      ratio: getContrast(palette[mark], palette[background]),
    })).filter(({ ratio }) => !(ratio >= CONTROL_RATIO));

    expect(tooPale).toEqual([]);
  });

  it('reads a different colour for each accent and theme', () => {
    const primaries = CASES.map(({ accent, theme }) => getPalette(accent, theme).primary);

    expect(new Set(primaries).size).toBe(CASES.length);
  });

  it.each(THEMES)('uses the %s colours of the design tokens', (theme) => {
    const tokens: { name: string; value: Record<Theme, string> }[] = JSON.parse(
      readFileSync(join(__dirname, '..', '..', '..', 'design', 'tokens.json'), 'utf8'),
    ).color.tokens;
    const palette = getPalette('INDIGO', theme);
    const shared = tokens.filter(({ name }) => palette[name] !== undefined);

    expect(shared.length).toBeGreaterThanOrEqual(13);
    for (const { name, value } of shared) {
      expect({ name, color: palette[name] }).toEqual({ name, color: value[theme].toLowerCase() });
    }
  });
});
