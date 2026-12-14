/**
 * Harness mode: DEV (autonomous) or LOCKED (every write and every git command
 * asks for confirmation).
 *
 * The mode lives in `harness/mode`. LOCKED is the default and the only value
 * that may be committed. DEV is valid only when the line carries an HMAC made
 * with a key stored outside the repository (`~/.config/taftafgo/harness.key`),
 * which the agent can neither read nor write, and only until its expiry date.
 * Anything else (missing file, bad signature, expired, unreadable key) means LOCKED.
 */
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { HOME } from './paths.mjs';

export const Mode = { DEV: 'DEV', LOCKED: 'LOCKED' };

export const MODE_FILE = 'harness/mode';
export const KEY_FILE = path.join(HOME, '.config', 'taftafgo', 'harness.key');
export const MAX_DEV_HOURS = 168;

const SIGNATURE_VERSION = 'taftafgo-harness-v1';

const buildMessage = (expiresAt, repoRoot) => `${SIGNATURE_VERSION}|DEV|${expiresAt}|${repoRoot}`;

export const signDev = (key, expiresAt, repoRoot) =>
  crypto.createHmac('sha256', key).update(buildMessage(expiresAt, repoRoot)).digest('hex');

export const formatDevLine = (key, expiresAt, repoRoot) =>
  `DEV ${expiresAt} ${signDev(key, expiresAt, repoRoot)}\n`;

const locked = (reason) => ({ mode: Mode.LOCKED, reason });

/**
 * Parses the content of the mode file.
 * @param {{content: string | null, key: string | null, repoRoot: string, now: Date}} params
 */
export const parseMode = ({ content, key, repoRoot, now }) => {
  if (content === null) {
    return locked('mode file missing');
  }
  const line = content.trim();
  if (line === Mode.LOCKED) {
    return locked('mode file says LOCKED');
  }
  const parts = line.split(' ');
  if (parts.length !== 3 || parts[0] !== Mode.DEV) {
    return locked('mode file is not LOCKED nor a signed DEV line');
  }
  if (key === null) {
    return locked('signing key unavailable');
  }
  const [, expiresAt, signature] = parts;
  const expiry = Date.parse(expiresAt);
  if (Number.isNaN(expiry)) {
    return locked('invalid expiry date');
  }
  if (expiry <= now.getTime()) {
    return locked(`DEV expired at ${expiresAt}`);
  }
  if (expiry - now.getTime() > MAX_DEV_HOURS * 3600 * 1000) {
    return locked('DEV expiry too far in the future');
  }
  const expected = Buffer.from(signDev(key, expiresAt, repoRoot), 'hex');
  const actual = Buffer.from(signature, 'hex');
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return locked('invalid DEV signature');
  }

  return { mode: Mode.DEV, expiresAt, reason: `DEV until ${expiresAt}` };
};

const readOrNull = (file) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

/** Reads the current mode of the repository at `repoRoot`. */
export const readMode = (repoRoot, now = new Date()) =>
  parseMode({
    content: readOrNull(path.join(repoRoot, MODE_FILE)),
    key: readOrNull(KEY_FILE)?.trim() || null,
    repoRoot,
    now,
  });
