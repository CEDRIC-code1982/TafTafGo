#!/usr/bin/env node
/**
 * Checks or regenerates the integrity lock of the harness.
 *
 *   npm run harness:check    compares the working tree with harness/harness.lock
 *   npm run harness:relock   rewrites the lock (a human, after reviewing the change)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LOCK_FILE, checkLock, computeLock, createFsSource } from '../lib/lock.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const command = process.argv[2];
if (command === 'check') {
  const result = checkLock(createFsSource(REPO_ROOT));
  if (!result.ok) {
    fail(
      `Verrou du harness rompu :\n- ${result.differences.join('\n- ')}\nAprès relecture, un humain lance npm run harness:relock.`,
    );
  }
  process.stdout.write('Verrou du harness intact.\n');
} else if (command === 'write') {
  if (process.env.CLAUDECODE !== undefined || process.env.CLAUDE_CODE_CHILD_SESSION !== undefined) {
    fail('harness:relock est réservé à un humain, hors de toute session d’agent.');
  }
  fs.writeFileSync(path.join(REPO_ROOT, LOCK_FILE), computeLock(createFsSource(REPO_ROOT)));
  process.stdout.write(
    `${LOCK_FILE} régénéré : le relire et le commiter avec les fichiers modifiés.\n`,
  );
} else {
  fail('Usage : harness-lock.mjs check | write');
}
