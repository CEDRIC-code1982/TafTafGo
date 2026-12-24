#!/usr/bin/env node
/**
 * Git pre-commit hook: refuses a commit that carries a DEV mode line, a
 * secret file or secret content, or a harness change without its lock.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { checkLock, createIndexSource } from '../lib/lock.mjs';
import { MODE_FILE, Mode } from '../lib/mode.mjs';
import { isSecretPath } from '../lib/paths.mjs';
import { findSecrets } from '../lib/secrets.mjs';

const MAX_SCANNED_BYTES = 5 * 1024 * 1024;

const repoRoot = execFileSync('git', ['rev-parse', '--show-toplevel']).toString('utf8').trim();
const git = (args) => execFileSync('git', args, { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024 });

const errors = [];

const readIndexed = (file) => {
  try {
    return git(['show', `:${file}`]);
  } catch {
    return null;
  }
};

const indexedMode = readIndexed(MODE_FILE);
if (indexedMode === null || indexedMode.toString('utf8').trim() !== Mode.LOCKED) {
  errors.push(`${MODE_FILE} doit être commité avec la valeur LOCKED.`);
}

const stagedFiles = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
  .toString('utf8')
  .split('\0')
  .filter(Boolean);
for (const file of stagedFiles) {
  if (isSecretPath(path.join(repoRoot, file))) {
    errors.push(`fichier de secrets indexé : ${file}`);
    continue;
  }
  const content = readIndexed(file);
  if (content === null || content.length > MAX_SCANNED_BYTES) {
    continue;
  }
  const secrets = findSecrets(content.toString('utf8'));
  if (secrets.length > 0) {
    errors.push(`${file} contient un secret (${secrets.join(', ')}).`);
  }
}

let hasGitleaks = true;
try {
  execFileSync('gitleaks', ['version'], { stdio: 'ignore' });
} catch {
  hasGitleaks = false;
}
if (hasGitleaks) {
  try {
    execFileSync('gitleaks', ['git', '--pre-commit', '--staged', '--redact', '--no-banner'], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
  } catch {
    errors.push('gitleaks a détecté un secret dans les fichiers indexés.');
  }
}

const lock = checkLock(createIndexSource(repoRoot));
if (!lock.ok) {
  errors.push(
    `verrou du harness rompu (${lock.differences.join(' ; ')}) : un humain lance npm run harness:relock et commite le verrou.`,
  );
}

if (errors.length > 0) {
  process.stderr.write(`Commit refusé :\n- ${errors.join('\n- ')}\n`);
  process.exit(1);
}
