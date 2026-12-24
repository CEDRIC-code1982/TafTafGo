/**
 * Static checks of .claude/settings.json: the sandbox, the hooks and the
 * permissions must stay aligned with the policy of harness/lib, so that a
 * weakened setting fails the suite instead of going unnoticed.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { EDIT_TOOLS } from '../lib/domain-tests.mjs';
import { PROTECTED_PATHS, SECRET_HOME_DIRS } from '../lib/paths.mjs';
import { REPO_ROOT } from './helpers.mjs';

const settings = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.claude/settings.json'), 'utf8'));
const sandbox = settings.sandbox ?? {};
const filesystem = sandbox.filesystem ?? {};

const HOOK_EVENTS = [
  'ConfigChange',
  'PermissionRequest',
  'PostToolUse',
  'PreToolUse',
  'SessionStart',
  'Stop',
];
const FAIL_CLOSED_EVENTS = ['ConfigChange', 'PermissionRequest', 'PreToolUse'];
const GUARDED_TOOLS = [
  'Bash',
  'Monitor',
  'PowerShell',
  'Read',
  'Edit',
  'Write',
  'NotebookEdit',
  'MultiEdit',
  'Glob',
  'Grep',
  'WebFetch',
  'mcp__gitlab__create_issue',
];
const SECRET_ENV_VARS = [
  'EXPO_TOKEN',
  'GH_TOKEN',
  'GITHUB_TOKEN',
  'GITLAB_TOKEN',
  'SUPABASE_ACCESS_TOKEN',
  'SUPABASE_DB_PASSWORD',
  'SUPABASE_SERVICE_ROLE_KEY',
];

/** The whole of .git/ cannot be denied (commits write to it): its executable parts are. */
const toSandboxPaths = (protectedPath) =>
  protectedPath === '.git/'
    ? ['./.git/hooks', './.git/config', './.git/info']
    : [`./${protectedPath.replace(/\/$/, '')}`];

describe('réglages : sandbox', () => {
  it('est actif, obligatoire et sans échappatoire', () => {
    assert.equal(sandbox.enabled, true);
    assert.equal(sandbox.failIfUnavailable, true);
    assert.equal(sandbox.allowUnsandboxedCommands, false);
    assert.equal(sandbox.autoAllowBashIfSandboxed, false);
    assert.equal(filesystem.disabled, undefined);
  });

  it('ne sort du sandbox que git push, fetch, pull et gh', () => {
    assert.deepEqual([...(sandbox.excludedCommands ?? [])].sort(), [
      'gh *',
      'git fetch *',
      'git pull *',
      'git push *',
    ]);
  });

  it('interdit l’écriture de chaque chemin protégé par la politique', () => {
    for (const protectedPath of PROTECTED_PATHS) {
      for (const expected of toSandboxPaths(protectedPath)) {
        assert.ok(filesystem.denyWrite?.includes(expected), `denyWrite sans ${expected}`);
      }
    }
    assert.equal(filesystem.allowWrite, undefined);
  });

  // Claude Code turns every Edit deny rule into a sandbox write ban: one on
  // .git/ stops git itself (index.lock, objects, refs), so the agent can no
  // longer commit. The hook already refuses Edit and Write on .git/, and the
  // sandbox keeps .git/hooks, .git/config and .git/info out of reach.
  it('laisse git écrire dans .git depuis le sandbox', () => {
    const deny = settings.permissions?.deny ?? [];
    const gitRules = deny.filter((rule) => /^Edit\((\*\*)?\/\.git\//.test(rule));
    assert.deepEqual(gitRules, []);
  });

  it('interdit la lecture de chaque dossier de secrets et des .env', () => {
    for (const dir of SECRET_HOME_DIRS) {
      assert.ok(filesystem.denyRead?.includes(`~/${dir}`), `denyRead sans ~/${dir}`);
    }
    for (const envFile of ['./.env', './.env.local', './supabase/.env']) {
      assert.ok(filesystem.denyRead?.includes(envFile), `denyRead sans ${envFile}`);
    }
    assert.equal(filesystem.allowRead, undefined);
  });

  it('retire les variables secrètes et limite le réseau au registre npm', () => {
    const names = (sandbox.credentials?.envVars ?? []).map((entry) => entry.name);
    for (const name of SECRET_ENV_VARS) {
      assert.ok(names.includes(name), `credentials.envVars sans ${name}`);
    }
    assert.deepEqual(sandbox.network?.allowedDomains, ['registry.npmjs.org']);
    assert.equal(sandbox.network?.allowUnixSockets, undefined);
    assert.equal(sandbox.network?.allowLocalBinding, undefined);
  });
});

describe('réglages : hooks', () => {
  it('branche exactement les événements gérés par hook.mjs', () => {
    assert.deepEqual(Object.keys(settings.hooks ?? {}).sort(), HOOK_EVENTS);
    assert.equal(settings.disableAllHooks, undefined);
  });

  for (const event of HOOK_EVENTS) {
    it(`${event} appelle hook.mjs avec le bon événement`, () => {
      const commands = settings.hooks[event].flatMap((matcher) => matcher.hooks);
      assert.equal(commands.length, 1);
      const [hook] = commands;
      assert.equal(hook.type, 'command');
      assert.equal(hook.command, `node "$CLAUDE_PROJECT_DIR/harness/hooks/hook.mjs" ${event}`);
      assert.equal(hook.async, undefined);
      if (FAIL_CLOSED_EVENTS.includes(event)) {
        assert.equal(hook.onFailure, 'block', `${event} doit bloquer si le hook échoue`);
      }
    });
  }

  it('PreToolUse couvre tous les outils gardés, MCP compris', () => {
    const [{ matcher }] = settings.hooks.PreToolUse;
    const pattern = new RegExp(`^(?:${matcher})$`);
    for (const tool of GUARDED_TOOLS) {
      assert.ok(pattern.test(tool), `matcher PreToolUse sans ${tool}`);
    }
  });

  it('PostToolUse voit chaque outil qui modifie un fichier', () => {
    const [{ matcher }] = settings.hooks.PostToolUse;
    const pattern = new RegExp(`^(?:${matcher})$`);
    for (const tool of EDIT_TOOLS) {
      assert.ok(pattern.test(tool), `matcher PostToolUse sans ${tool}`);
    }
  });

  it('PermissionRequest voit toutes les demandes', () => {
    assert.equal(settings.hooks.PermissionRequest[0].matcher, '*');
  });
});

describe('réglages : permissions et divers', () => {
  it('n’accorde aucune permission et bloque les écritures hors du dépôt', () => {
    const permissions = settings.permissions ?? {};
    assert.equal(permissions.allow, undefined);
    assert.equal(permissions.ask, undefined);
    assert.equal(permissions.defaultMode, undefined);
    assert.equal(permissions.additionalDirectories, undefined);
    assert.equal(permissions.blockWritesOutsideWorkingDirectories, true);
    for (const rule of ['Bash(npm run harness:unlock*)', 'Edit(/harness/**)', 'PowerShell']) {
      assert.ok(permissions.deny?.includes(rule), `deny sans ${rule}`);
    }
  });

  it('désactive l’attribution et le shell des skills', () => {
    assert.deepEqual(settings.attribution, { commit: '', pr: '', sessionUrl: false });
    assert.equal(settings.includeCoAuthoredBy, undefined);
    assert.equal(settings.disableSkillShellExecution, true);
  });
});
