#!/usr/bin/env node
/**
 * Switches the harness mode.
 *
 *   npm run harness:lock     back to LOCKED (the agent may run it)
 *   npm run harness:unlock   DEV for 1 to 168 hours (a human, in a terminal)
 *   npm run harness:status   prints the current mode
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

import { KEY_FILE, MAX_DEV_HOURS, MODE_FILE, Mode, formatDevLine, readMode } from '../lib/mode.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODE_PATH = path.join(REPO_ROOT, MODE_FILE);
const DEFAULT_DEV_HOURS = 8;

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const printStatus = () => {
  const state = readMode(REPO_ROOT);
  const line =
    state.mode === Mode.DEV
      ? `Mode DEV jusqu’au ${state.expiresAt}.`
      : `Mode LOCKED (${state.reason}).`;
  process.stdout.write(`${line}\n`);
};

const lock = () => {
  const current = fs.existsSync(MODE_PATH) ? fs.readFileSync(MODE_PATH, 'utf8').trim() : null;
  if (current === Mode.LOCKED) {
    process.stdout.write('Déjà LOCKED.\n');

    return;
  }
  fs.writeFileSync(MODE_PATH, `${Mode.LOCKED}\n`);
  process.stdout.write('Mode LOCKED posé.\n');
};

const readOrCreateKey = () => {
  if (fs.existsSync(KEY_FILE)) {
    return fs.readFileSync(KEY_FILE, 'utf8').trim();
  }
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
  const key = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(KEY_FILE, `${key}\n`, { mode: 0o600 });
  process.stdout.write(`Clé de signature créée : ${KEY_FILE}\n`);

  return key;
};

const unlock = async () => {
  if (process.env.CLAUDECODE !== undefined || process.env.CLAUDE_CODE_CHILD_SESSION !== undefined) {
    fail(
      'harness:unlock est réservé à un humain : le lancer dans un terminal, hors de toute session d’agent.',
    );
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    fail('harness:unlock exige un terminal interactif.');
  }
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await prompt.question(
      `Durée du mode DEV en heures (1 à ${MAX_DEV_HOURS}, ${DEFAULT_DEV_HOURS} par défaut) : `,
    );
    const hours = answer.trim() === '' ? DEFAULT_DEV_HOURS : Number(answer.trim());
    if (!Number.isInteger(hours) || hours < 1 || hours > MAX_DEV_HOURS) {
      fail(`Durée invalide : un entier de 1 à ${MAX_DEV_HOURS}.`);
    }
    const confirmation = await prompt.question('Taper DEV pour confirmer : ');
    if (confirmation.trim() !== Mode.DEV) {
      fail('Abandon : mode inchangé.');
    }
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    fs.writeFileSync(MODE_PATH, formatDevLine(readOrCreateKey(), expiresAt, REPO_ROOT));
    try {
      // Keeps the DEV line out of `git add .`; the pre-commit hook refuses it anyway.
      execFileSync('git', ['update-index', '--skip-worktree', MODE_FILE], {
        cwd: REPO_ROOT,
        stdio: 'ignore',
      });
    } catch {
      process.stdout.write('Avertissement : harness/mode n’a pas pu être exclu de l’index.\n');
    }
    process.stdout.write(
      `Mode DEV jusqu’au ${expiresAt}. Retour en LOCKED : npm run harness:lock.\n`,
    );
  } finally {
    prompt.close();
  }
};

const command = process.argv[2];
switch (command) {
  case 'lock':
    lock();
    break;
  case 'unlock':
    await unlock();
    break;
  case 'status':
    printStatus();
    break;
  default:
    fail('Usage : mode.mjs lock | unlock | status');
}
