/**
 * Unit tests of the harness building blocks: signed mode file, secret
 * detection and lock of the harness files.
 */
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { describe, it } from 'node:test';

import { getDomainRelativePath, getEditedPath, summarizeTestOutput } from '../lib/domain-tests.mjs';
import { checkLock, computeLock, LOCK_FILE } from '../lib/lock.mjs';
import { formatDevLine, MAX_DEV_HOURS, Mode, parseMode } from '../lib/mode.mjs';
import { findSecrets } from '../lib/secrets.mjs';
import { FAKE_SECRETS, REPO_ROOT } from './helpers.mjs';

const KEY = 'k'.repeat(64);
const NOW = new Date('2026-12-11T10:00:00Z');
const inHours = (hours) => new Date(NOW.getTime() + hours * 3600 * 1000).toISOString();
const parse = (content, overrides = {}) =>
  parseMode({ content, key: KEY, repoRoot: REPO_ROOT, now: NOW, ...overrides });

describe('fichier de mode', () => {
  it('lit LOCKED', () => {
    assert.equal(parse('LOCKED\n').mode, Mode.LOCKED);
  });

  it('accepte une ligne DEV signée et non expirée', () => {
    const result = parse(formatDevLine(KEY, inHours(8), REPO_ROOT));
    assert.equal(result.mode, Mode.DEV);
    assert.equal(result.expiresAt, inHours(8));
  });

  const lockedCases = {
    'fichier absent': [null],
    'contenu inconnu': ['UNLOCKED\n'],
    'DEV sans signature': ['DEV\n'],
    'DEV signé par une autre clé': [formatDevLine('x'.repeat(64), inHours(8), REPO_ROOT)],
    'DEV signé pour un autre dépôt': [formatDevLine(KEY, inHours(8), '/somewhere/else')],
    'DEV expiré': [formatDevLine(KEY, inHours(-1), REPO_ROOT)],
    'DEV au-delà de la durée maximale': [formatDevLine(KEY, inHours(MAX_DEV_HOURS + 1), REPO_ROOT)],
    'date invalide': [`DEV not-a-date ${'0'.repeat(64)}\n`],
    'signature tronquée': [formatDevLine(KEY, inHours(8), REPO_ROOT).slice(0, -10)],
    'clé de signature absente': [formatDevLine(KEY, inHours(8), REPO_ROOT), { key: null }],
  };
  for (const [label, [content, overrides]] of Object.entries(lockedCases)) {
    it(`retombe en LOCKED : ${label}`, () => {
      assert.equal(parse(content, overrides).mode, Mode.LOCKED);
    });
  }

  it('refuse une date d’expiration modifiée après signature', () => {
    const line = formatDevLine(KEY, inHours(8), REPO_ROOT);
    const tampered = line.replace(inHours(8), inHours(100));
    assert.equal(parse(tampered).mode, Mode.LOCKED);
  });
});

describe('détection des secrets', () => {
  for (const [name, value] of Object.entries(FAKE_SECRETS)) {
    it(`détecte ${name}`, () => {
      assert.ok(findSecrets(`const config = "${value}";`).length > 0);
    });
  }

  const cleanContents = [
    'const url = process.env.EXPO_PUBLIC_SUPABASE_URL;',
    `const key = '${'sb_' + 'publishable_' + 'abcdef'}';`,
    'postgres://postgres:postgres@127.0.0.1:54322/postgres',
    'postgres://postgres:postgres@localhost:54322/postgres',
    'EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}',
    'SUPABASE_SERVICE_ROLE_KEY=',
  ];
  for (const content of cleanContents) {
    it(`ne signale pas : ${content}`, () => {
      assert.deepEqual(findSecrets(content), []);
    });
  }
});

/** In-memory source of files for the lock functions. */
const createMemorySource = (files) => ({
  listFiles: () => [...files.keys()],
  readFile: (relativePath) =>
    files.has(relativePath) ? Buffer.from(files.get(relativePath)) : null,
});

describe('verrou des fichiers du harness', () => {
  const baseFiles = () =>
    new Map([
      ['harness/lib/a.mjs', 'a'],
      ['.claude/settings.json', '{}'],
      ['CLAUDE.md', '# x'],
      ['harness/mode', 'LOCKED\n'],
      ['src/App.tsx', 'app'],
    ]);
  const lockedFiles = () => {
    const files = baseFiles();
    files.set(LOCK_FILE, computeLock(createMemorySource(files)));

    return files;
  };

  it('ne verrouille ni le code applicatif, ni le fichier de mode, ni le verrou lui-même', () => {
    const lock = computeLock(createMemorySource(baseFiles()));
    assert.match(lock, /harness\/lib\/a\.mjs/);
    assert.doesNotMatch(lock, /src\/App\.tsx|harness\/mode|harness\.lock/);
  });

  it('accepte un arbre conforme au verrou', () => {
    assert.deepEqual(checkLock(createMemorySource(lockedFiles())), { ok: true, differences: [] });
  });

  it('accepte un changement de mode ou de code applicatif', () => {
    const files = lockedFiles();
    files.set('harness/mode', 'DEV x y\n');
    files.set('src/App.tsx', 'changed');
    assert.equal(checkLock(createMemorySource(files)).ok, true);
  });

  const brokenCases = {
    'fichier modifié': (files) => files.set('harness/lib/a.mjs', 'b'),
    'fichier ajouté': (files) => files.set('harness/lib/b.mjs', 'b'),
    'fichier supprimé': (files) => files.delete('CLAUDE.md'),
    'réglages modifiés': (files) => files.set('.claude/settings.json', '{"hooks":{}}'),
    'verrou absent': (files) => files.delete(LOCK_FILE),
  };
  for (const [label, mutate] of Object.entries(brokenCases)) {
    it(`détecte : ${label}`, () => {
      const files = lockedFiles();
      mutate(files);
      const result = checkLock(createMemorySource(files));
      assert.equal(result.ok, false);
      assert.ok(result.differences.length > 0);
    });
  }
});

describe('domain-tests : déclenchement des tests du domaine', () => {
  it('lit le chemin modifié des outils d’écriture seulement', () => {
    assert.equal(getEditedPath({ tool_name: 'Edit', tool_input: { file_path: 'a.ts' } }), 'a.ts');
    assert.equal(
      getEditedPath({ tool_name: 'NotebookEdit', tool_input: { notebook_path: 'n.ipynb' } }),
      'n.ipynb',
    );
    assert.equal(getEditedPath({ tool_name: 'Read', tool_input: { file_path: 'a.ts' } }), null);
    assert.equal(getEditedPath({ tool_name: 'Write', tool_input: {} }), null);
    assert.equal(getEditedPath(null), null);
  });

  it('reconnaît les fichiers du domaine, et eux seuls', () => {
    const root = '/repo';
    assert.equal(
      getDomainRelativePath('/repo/src/services/domain/trip/a.ts', root),
      'src/services/domain/trip/a.ts',
    );
    assert.equal(
      getDomainRelativePath('packages/domain/src/a.ts', root),
      'packages/domain/src/a.ts',
    );
    assert.equal(getDomainRelativePath('/repo/src/services/data/trip/a.ts', root), null);
    assert.equal(getDomainRelativePath('/repo/src/services/domainx/a.ts', root), null);
    assert.equal(getDomainRelativePath('/other/src/services/domain/a.ts', root), null);
    assert.equal(getDomainRelativePath('/repo/../repo2/packages/domain/a.ts', root), null);
  });

  it('garde la fin de la sortie des tests', () => {
    const output = Array.from({ length: 50 }, (_, i) => `line ${i}`).join('\n');
    const summary = summarizeTestOutput(`${output}\n\n`, 3);
    assert.equal(summary, 'line 47\nline 48\nline 49');
  });
});
