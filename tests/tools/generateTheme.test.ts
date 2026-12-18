/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  generateThemeFiles,
  listFontFaces,
  removePrefix,
  toCamelCase,
  toFontFace,
  toPixels,
  TOKENS_PATH,
} from '../../tools/generateTheme';

const ROOT = join(__dirname, '..', '..');

const readRepositoryFile = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

const TOKENS: unknown = JSON.parse(readRepositoryFile(TOKENS_PATH));

describe('generateThemeFiles', () => {
  it.each(generateThemeFiles(TOKENS).map((file) => [file.path, file.content]))(
    '%s matches design/tokens.json (run `npm run theme:generate` after changing the tokens)',
    (path, content) => {
      expect(readRepositoryFile(path)).toBe(content);
    },
  );

  it('refuses tokens that do not follow the expected shape', () => {
    expect(() => generateThemeFiles({ color: { tokens: [] } })).toThrow();
  });
});

describe('listFontFaces', () => {
  it('lists each face once, ordered by module', () => {
    const tokens = {
      families: { display: '"Bricolage Grotesque", system-ui', text: 'Inter, system-ui' },
      groups: [
        { family: 'text', styles: [{ fontWeight: 600 }, { fontWeight: 400 }, { fontWeight: 600 }] },
        { family: 'display', styles: [{ fontWeight: 800 }] },
      ],
    };

    const names = listFontFaces({ type: tokens } as unknown as Parameters<typeof listFontFaces>[0]);

    expect(names.map((face) => face.name)).toEqual([
      'BricolageGrotesque_800ExtraBold',
      'Inter_400Regular',
      'Inter_600SemiBold',
    ]);
  });
});

describe('token helpers', () => {
  it('turns kebab-case names into camelCase keys', () => {
    expect(toCamelCase('on-primary-soft')).toBe('onPrimarySoft');
    expect(toCamelCase('avatar-lg')).toBe('avatarLg');
    expect(toCamelCase('ink')).toBe('ink');
  });

  it('removes the family prefix of a token name', () => {
    expect(removePrefix('space-4', 'space-')).toBe('4');
    expect(() => removePrefix('gap-4', 'space-')).toThrow('should start with "space-"');
  });

  it('reads pixel lengths as numbers', () => {
    expect(toPixels('16px')).toBe(16);
    expect(toPixels('-0.6px')).toBe(-0.6);
  });

  it('finds the expo-google-fonts face of a font stack and a weight', () => {
    expect(toFontFace('"Bricolage Grotesque", system-ui, sans-serif', 800)).toEqual({
      name: 'BricolageGrotesque_800ExtraBold',
      module: '@expo-google-fonts/bricolage-grotesque/800ExtraBold',
    });
    expect(toFontFace('Inter, system-ui', 400).module).toBe('@expo-google-fonts/inter/400Regular');
  });

  it('refuses a weight that has no face', () => {
    expect(() => toFontFace('Inter', 450)).toThrow('No font face');
  });
});
