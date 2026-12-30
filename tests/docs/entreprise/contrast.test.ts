/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { readDemoFile, runDemoScripts } from '../../utils/companyDemo';
import {
  createPaletteReader,
  getContrast,
  listUnreadableControls,
  listUnreadableTexts,
  type Palette,
  THEMES,
  type Theme,
} from '../../utils/companyDemoColours';

const { colours, data } = runDemoScripts(['data.js', 'colours.js']);

const CASES = data.accents.flatMap(({ id }) => THEMES.map((theme) => ({ accent: id, theme })));

describe('contrast of the company space demo', () => {
  it.each(CASES)('keeps text at 4.5:1 or more with $accent in $theme', ({ accent, theme }) => {
    expect(listUnreadableTexts(createPaletteReader(accent, theme)())).toEqual([]);
  });

  it.each(CASES)('keeps controls at 3:1 or more with $accent in $theme', ({ accent, theme }) => {
    expect(listUnreadableControls(createPaletteReader(accent, theme)())).toEqual([]);
  });

  it('reads a different colour for each accent and theme', () => {
    const primaries = CASES.map(
      ({ accent, theme }) => createPaletteReader(accent, theme)()['primary'],
    );

    expect(CASES).toHaveLength(8);
    expect(new Set(primaries).size).toBe(CASES.length);
  });

  it.each(data.accents)('starts the charter from the light colour of $id', (accent) => {
    expect(createPaletteReader(accent.id, 'light')()['primary']).toBe(accent.lightPrimary);
  });

  it.each(CASES)('gives the buttons the colour of $accent in $theme', ({ accent, theme }) => {
    const palette = createPaletteReader(accent, theme)();

    expect(palette['primary']).toMatch(/^#[0-9a-f]{6}$/);
    expect([
      palette['button'],
      palette['on-button'],
      palette['button-border'],
      palette['button-outline'],
    ]).toEqual([palette['primary'], palette['on-primary'], palette['primary'], palette['primary']]);
  });

  it.each(THEMES)('keeps the %s sections of a charter that has no colour for them', (theme) => {
    const brand = { main: '#3b37d6', secondary: null, surface: null, button: null };
    const charter = createPaletteReader('CUSTOM', theme)(colours.listVariables(brand));
    const initial = createPaletteReader('INDIGO', theme)();

    expect([charter['surface-card'], charter['border']]).toEqual([
      initial['surface-card'],
      initial['border'],
    ]);
  });

  it('sets the buttons of the charter after those that follow the accent, on each swatch', () => {
    const css = readDemoFile('style.css');
    const sharedRule = css.indexOf(':root,\n[data-accent] {\n  --button: var(--primary);');

    expect(sharedRule).toBeGreaterThan(css.indexOf("[data-accent='BURGUNDY'] {"));
    // Same weight for both selectors: the last one in the file wins.
    expect(css.indexOf("[data-accent='CUSTOM'] {")).toBeGreaterThan(sharedRule);
    expect(css.lastIndexOf('--button: var(--primary);')).toBeLessThan(
      css.indexOf('--button: var(--brand-light-button);'),
    );
  });

  it('prints the sections on white, and keeps the light colours readable on it', () => {
    const css = readDemoFile('style.css');
    const printRule = css.indexOf(
      "[data-accent='CUSTOM'] {\n    --surface-card: var(--paper);",
      css.indexOf('@media print {'),
    );
    const brand = { main: '#ffe600', secondary: null, surface: '#ff8800', button: '#ffe600' };
    const palette = createPaletteReader('CUSTOM', 'light')(colours.listVariables(brand));
    const printed: Palette = { ...palette, 'surface-card': palette['paper'] ?? '' };

    expect(css.indexOf('@media print {')).toBeGreaterThan(0);
    expect(printRule).toBeGreaterThan(css.lastIndexOf('--surface-card: var(--brand-dark-surface)'));
    expect(listUnreadableTexts(printed)).toEqual([]);
    expect(listUnreadableControls(printed)).toEqual([]);
    expect(getContrast(printed['button-outline'], printed['paper'])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CASES)('keeps the band of the poster in its accent with $accent', (options) => {
    const palette = createPaletteReader(options.accent, options.theme)();

    expect(palette['paper-band']).toBe(palette['paper-accent']);
  });

  it.each(THEMES)('uses the %s colours of the design tokens', (theme) => {
    const tokens: { name: string; value: Record<Theme, string> }[] = JSON.parse(
      readFileSync(join(__dirname, '..', '..', '..', 'design', 'tokens.json'), 'utf8'),
    ).color.tokens;
    const palette = createPaletteReader('INDIGO', theme)();
    const shared = tokens.filter(({ name }) => palette[name] !== undefined);

    expect(shared.length).toBeGreaterThanOrEqual(13);
    for (const { name, value } of shared) {
      expect({ name, color: palette[name] }).toEqual({ name, color: value[theme].toLowerCase() });
    }
  });
});
