#!/usr/bin/env node
/**
 * Single entry point of the Claude Code hooks of this repository.
 *
 * Usage (from .claude/settings.json): node harness/hooks/hook.mjs <Event>
 * The event payload comes on stdin as JSON. A denial exits with code 2 so
 * it blocks whatever the event, and every hook is declared with
 * `onFailure: "block"` so a crash blocks too.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DOMAIN_TEST_SCRIPT,
  getDomainRelativePath,
  getEditedPath,
  summarizeTestOutput,
} from '../lib/domain-tests.mjs';
import { checkLock, createFsSource } from '../lib/lock.mjs';
import { MODE_FILE, Mode, readMode } from '../lib/mode.mjs';
import { evaluateTool } from '../lib/tool-policy.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Config sources whose live changes are refused for the rest of the session. */
const GUARDED_CONFIG_SOURCES = ['project_settings', 'local_settings', 'skills'];

const readStdin = () => {
  const raw = fs.readFileSync(0, 'utf8');

  return raw.trim() === '' ? {} : JSON.parse(raw);
};

const runGit = (args) => {
  try {
    return execFileSync('git', args, { cwd: REPO_ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .trim();
  } catch {
    return null;
  }
};

const createContext = (payload) => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));

  return {
    repoRoot: REPO_ROOT,
    cwd: typeof payload.cwd === 'string' && payload.cwd !== '' ? payload.cwd : REPO_ROOT,
    mode: readMode(REPO_ROOT).mode,
    scripts: Object.keys(packageJson.scripts ?? {}),
    git: {
      currentBranch: () => runGit(['symbolic-ref', '--short', '-q', 'HEAD']),
      upstream: () => runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']),
      isBranch: (name) =>
        runGit(['show-ref', '--verify', '--quiet', `refs/heads/${name}`]) !== null,
    },
  };
};

const block = (reason) => {
  process.stderr.write(`Harness TafTafGo : ${reason}\n`);
  process.exit(2);
};

const reply = (output) => {
  process.stdout.write(`${JSON.stringify(output)}\n`);
  process.exit(0);
};

const lockRepository = () => {
  fs.writeFileSync(path.join(REPO_ROOT, MODE_FILE), `${Mode.LOCKED}\n`);
};

const handlePreToolUse = (payload, eventName) => {
  const result = evaluateTool(payload, createContext(payload));
  if (result.decision === 'deny') {
    block(result.reason);
  }
  if (result.decision === 'ask' && eventName !== 'PreToolUse') {
    block(`${result.reason} (pas de confirmation possible ici)`);
  }
  if (result.action === 'lock') {
    lockRepository();
  }
  reply({
    hookSpecificOutput: {
      hookEventName: eventName,
      permissionDecision: result.decision,
      permissionDecisionReason: `Harness TafTafGo : ${result.reason}`,
    },
  });
};

const handlePermissionRequest = (payload) => {
  const result = evaluateTool(payload, createContext(payload));
  if (result.decision === 'deny') {
    reply({
      hookSpecificOutput: {
        hookEventName: 'PermissionRequest',
        decision: { behavior: 'deny', message: `Harness TafTafGo : ${result.reason}` },
      },
    });
  }
  // Anything else goes to the human prompt: this hook never grants a permission.
  process.exit(0);
};

const describeState = () => {
  const state = readMode(REPO_ROOT);
  const lock = checkLock(createFsSource(REPO_ROOT));
  const modeLine =
    state.mode === Mode.DEV
      ? `Mode DEV jusqu’au ${state.expiresAt} : écritures et git sur les branches de travail sans confirmation.`
      : `Mode LOCKED (${state.reason}) : toute écriture et toute commande git demandent une confirmation.`;
  const lockLine = lock.ok
    ? 'Verrou du harness intact.'
    : `Verrou du harness rompu : ${lock.differences.join(' ; ')}. Le signaler à l’humain.`;

  return { modeLine, lockLine, isLockOk: lock.ok };
};

const handleSessionStart = () => {
  const { modeLine, lockLine } = describeState();
  reply({
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: `Harness TafTafGo. ${modeLine} ${lockLine} Invariants dans tous les modes : pas de push sur main ni develop (une branche par implémentation, créée depuis develop, puis PR vers develop), pas de force-push, pas de secrets, rien hors du dépôt ; .claude/, harness/ et .husky/ ne se modifient pas ; harness:unlock est réservé à l’humain.`,
    },
  });
};

const handleConfigChange = (payload) => {
  if (GUARDED_CONFIG_SOURCES.includes(payload.source)) {
    block(
      'modification de la configuration du projet en cours de session refusée : relancer la session.',
    );
  }
  process.exit(0);
};

/** Generous on purpose: Jest starts slowly, and a timeout is reported as a failure. */
const DOMAIN_TEST_TIMEOUT_MS = 150_000;

const hasDomainTestScript = () => {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));

    return typeof manifest.scripts?.[DOMAIN_TEST_SCRIPT] === 'string';
  } catch {
    return false;
  }
};

const handlePostToolUse = (payload) => {
  const editedPath = getEditedPath(payload);
  const domainPath = editedPath === null ? null : getDomainRelativePath(editedPath, REPO_ROOT);
  if (domainPath === null || !hasDomainTestScript()) {
    process.exit(0);
  }
  const result = spawnSync('npm', ['run', '--silent', DOMAIN_TEST_SCRIPT], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
    timeout: DOMAIN_TEST_TIMEOUT_MS,
  });
  if (result.status === 0) {
    process.exit(0);
  }
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const cause = result.error ? `\n${result.error.message}` : '';
  // `decision: block` on PostToolUse cannot undo the edit: it hands the reason
  // back to the agent, which must fix the domain before going on.
  reply({
    decision: 'block',
    reason: `Tests du domaine en échec après la modification de ${domainPath} (npm run ${DOMAIN_TEST_SCRIPT}) :${cause}\n${summarizeTestOutput(output)}`,
  });
};

const handleStop = () => {
  const { lockLine, isLockOk } = describeState();
  if (!isLockOk) {
    reply({ systemMessage: lockLine });
  }
  process.exit(0);
};

const main = () => {
  const eventName = process.argv[2];
  const payload = readStdin();
  switch (eventName) {
    case 'PreToolUse':
      handlePreToolUse(payload, eventName);
      break;
    case 'PreSkillShellCommand':
      // PowerShell lines stay PowerShell, so the policy refuses them.
      handlePreToolUse({ ...payload, tool_name: payload.tool_name ?? 'Bash' }, eventName);
      break;
    case 'PermissionRequest':
      handlePermissionRequest(payload);
      break;
    case 'PostToolUse':
      handlePostToolUse(payload);
      break;
    case 'SessionStart':
      handleSessionStart();
      break;
    case 'ConfigChange':
      handleConfigChange(payload);
      break;
    case 'Stop':
      handleStop();
      break;
    default:
      block(`événement de hook inconnu : ${eventName}`);
  }
};

try {
  main();
} catch (error) {
  block(
    `erreur interne du hook (${error instanceof Error ? error.message : String(error)}) : action bloquée par sécurité.`,
  );
}
