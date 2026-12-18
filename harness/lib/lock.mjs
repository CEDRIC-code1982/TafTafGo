/**
 * Integrity lock of the harness: a list of SHA-256 digests of every file
 * that defines the rules (hooks, policies, settings, git hooks, lint and
 * architecture configs).
 *
 * The lock is regenerated only by a human (`npm run harness:relock`). The
 * pre-commit hook and the CI refuse any change to these files that does not
 * come with a matching lock, so a rule cannot be weakened silently.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const LOCK_FILE = 'harness/harness.lock';

/** Files and directories covered by the lock, relative to the repository root. */
const LOCKED_ROOTS = [
  '.claude/settings.json',
  '.claude/hooks',
  '.husky',
  '.dependency-cruiser.cjs',
  '.gitleaks.toml',
  'CLAUDE.md',
  'commitlint.config.js',
  'eslint.config.js',
  'harness',
  'jest.config.js',
  'tsconfig.json',
];

/** Paths under the locked roots that change on purpose without a relock. */
const isExcluded = (relativePath) =>
  relativePath === LOCK_FILE ||
  relativePath === 'harness/mode' ||
  relativePath.startsWith('.husky/_/');

const isLocked = (relativePath) =>
  !isExcluded(relativePath) &&
  LOCKED_ROOTS.some((root) => relativePath === root || relativePath.startsWith(`${root}/`));

const digest = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

/**
 * Reads the working tree.
 * @param {string} repoRoot
 */
export const createFsSource = (repoRoot) => {
  const walk = (relativeDir) => {
    const absoluteDir = path.join(repoRoot, relativeDir);
    const files = [];
    for (const entry of fs.readdirSync(absoluteDir, { withFileTypes: true })) {
      const relativePath = path.posix.join(relativeDir, entry.name);
      if (entry.isDirectory()) {
        files.push(...walk(relativePath));
      } else {
        files.push(relativePath);
      }
    }

    return files;
  };

  return {
    listFiles: () => {
      const files = [];
      for (const root of LOCKED_ROOTS) {
        const absolutePath = path.join(repoRoot, root);
        if (!fs.existsSync(absolutePath)) {
          continue;
        }
        if (fs.statSync(absolutePath).isDirectory()) {
          files.push(...walk(root));
        } else {
          files.push(root);
        }
      }

      return files;
    },
    readFile: (relativePath) => {
      const absolutePath = path.join(repoRoot, relativePath);

      return fs.existsSync(absolutePath) ? fs.readFileSync(absolutePath) : null;
    },
  };
};

/**
 * Reads the git index, as the pre-commit hook must check what is about to
 * be committed rather than the working tree.
 * @param {string} repoRoot
 */
export const createIndexSource = (repoRoot) => {
  const git = (args) => execFileSync('git', args, { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024 });
  const entries = new Map();
  for (const record of git(['ls-files', '-s', '-z']).toString('utf8').split('\0')) {
    const match = /^\d+ ([0-9a-f]+) \d+\t(.+)$/s.exec(record);
    if (match !== null) {
      entries.set(match[2], match[1]);
    }
  }

  return {
    listFiles: () => [...entries.keys()],
    readFile: (relativePath) => {
      const objectId = entries.get(relativePath);

      return objectId === undefined ? null : git(['cat-file', 'blob', objectId]);
    },
  };
};

/**
 * Builds the lock content from a source.
 * @param {{listFiles: () => string[], readFile: (p: string) => Buffer | null}} source
 */
export const computeLock = (source) => {
  const lines = [];
  const files = source.listFiles().filter(isLocked).sort();
  for (const relativePath of files) {
    const content = source.readFile(relativePath);
    if (content !== null) {
      lines.push(`${digest(content)}  ${relativePath}`);
    }
  }

  return `${lines.join('\n')}\n`;
};

/**
 * Compares the stored lock with the files of the source.
 * @returns {{ok: boolean, differences: string[]}}
 */
export const checkLock = (source) => {
  const stored = source.readFile(LOCK_FILE);
  if (stored === null) {
    return { ok: false, differences: [`${LOCK_FILE} absent`] };
  }
  const parse = (content) => {
    const map = new Map();
    for (const line of content.split('\n')) {
      const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
      if (match !== null) {
        map.set(match[2], match[1]);
      }
    }

    return map;
  };
  const expected = parse(stored.toString('utf8'));
  const actual = parse(computeLock(source));
  const differences = [];
  for (const [file, hash] of actual) {
    if (!expected.has(file)) {
      differences.push(`non verrouillé : ${file}`);
    } else if (expected.get(file) !== hash) {
      differences.push(`modifié : ${file}`);
    }
  }
  for (const file of expected.keys()) {
    if (!actual.has(file)) {
      differences.push(`supprimé : ${file}`);
    }
  }

  return { ok: differences.length === 0, differences };
};
