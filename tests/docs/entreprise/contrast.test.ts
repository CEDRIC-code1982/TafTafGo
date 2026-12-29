/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { runDemoScripts } from '../../utils/companyDemo';
import {
  createPaletteReader,
  listUnreadableControls,
  listUnreadableTexts,
  THEMES,
  type Theme,
} from '../../utils/companyDemoColours';

const { data } = runDemoScripts(['data.js']);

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
