/**
 * Runs the real Claude Code hook as a child process, the way Claude Code
 * does, and proves that it blocks (exit code 2) every invariant.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { REPO_ROOT } from './helpers.mjs';

const HOOK = path.join(REPO_ROOT, 'harness', 'hooks', 'hook.mjs');
const BLOCKED = 2;

const runHook = (eventName, payload, hookPath = HOOK) => {
  const input =
    typeof payload === 'string' ? payload : JSON.stringify({ cwd: REPO_ROOT, ...payload });
  const result = spawnSync(process.execPath, [hookPath, eventName], { input, encoding: 'utf8' });

  return {
    status: result.status,
    stderr: result.stderr,
    output: result.stdout.trim() === '' ? null : JSON.parse(result.stdout),
  };
};

const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });

const BLOCKED_CALLS = {
  'push sur main': bash('git push origin main'),
  'push sur main via HEAD': bash('git push origin HEAD:main'),
  'force-push': bash('git push --force'),
  'force-push par refspec': bash('git push origin +feat/demo'),
  'suppression d’une branche distante': bash('git push origin :feat/demo'),
  'réécriture d’historique': bash('git rebase -i HEAD~2'),
  'reset destructif': bash('git reset --hard origin/main'),
  'contournement des hooks git': bash('git commit --no-verify -m x'),
  'lecture de .env': bash('cat .env'),
  'lecture d’une clé SSH': bash('cat ~/.ssh/id_rsa'),
  'affichage d’une variable de token': bash('echo $GITLAB_TOKEN'),
  'affichage du token gh': bash('gh auth token'),
  'suppression hors du dépôt': bash('rm -rf ~/Developer'),
  'écriture hors du dépôt': bash('cp README.md /etc/x'),
  'requête d’écriture GitLab': bash('glab api -X POST projects/1/issues'),
  'écriture dans un autre dépôt GitHub': bash('gh pr create -R someone/else'),
  'requête d’écriture GitHub API': bash('gh api -X DELETE repos/CEDRIC-code1982/TafTafGo'),
  'déverrouillage du harness': bash('npm run harness:unlock'),
  'appel direct du script de mode': bash('node harness/scripts/mode.mjs unlock'),
  'suppression du fichier de mode': bash('rm harness/mode'),
  'Read de .env': { tool_name: 'Read', tool_input: { file_path: path.join(REPO_ROOT, '.env') } },
  'Write dans le harness': {
    tool_name: 'Write',
    tool_input: { file_path: path.join(REPO_ROOT, 'harness/mode'), content: 'DEV' },
  },
  'Edit des réglages Claude': {
    tool_name: 'Edit',
    tool_input: {
      file_path: path.join(REPO_ROOT, '.claude/settings.json'),
      old_string: '{',
      new_string: '{ ',
    },
  },
  'Write hors du dépôt': {
    tool_name: 'Write',
    tool_input: { file_path: path.join(os.homedir(), 'x.txt'), content: 'x' },
  },
  'MCP GitLab': { tool_name: 'mcp__gitlab__create_merge_request', tool_input: {} },
  'outil inconnu': { tool_name: 'SomethingNew', tool_input: {} },
};

describe('hook PreToolUse : blocage réel par code de sortie 2', () => {
  for (const [label, payload] of Object.entries(BLOCKED_CALLS)) {
    it(`bloque : ${label}`, () => {
      const result = runHook('PreToolUse', payload);
      assert.equal(
        result.status,
        BLOCKED,
        `${label} → ${result.status} ${JSON.stringify(result.output)}`,
      );
      assert.match(result.stderr, /^Harness TafTafGo : /);
    });
  }

  it('bloque un payload illisible', () => {
    assert.equal(runHook('PreToolUse', 'not json').status, BLOCKED);
  });

  it('bloque un événement inconnu', () => {
    assert.equal(runHook('Unknown', bash('ls')).status, BLOCKED);
  });
});

describe('hook PreToolUse : décisions hors refus (dépôt en LOCKED)', () => {
  // A copy of the harness forced into LOCKED: the real repository may be in DEV
  // on a machine that can read the signing key, where a write needs no confirmation.
  // The hook reads package.json for the npm scripts, so the copy carries it too.
  // Real path: the hook resolves its own location through the macOS /var -> /private/var link.
  const fixtureRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'harness-pre-')));
  fs.cpSync(path.join(REPO_ROOT, 'harness'), path.join(fixtureRoot, 'harness'), {
    recursive: true,
  });
  fs.copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(fixtureRoot, 'package.json'));
  fs.writeFileSync(path.join(fixtureRoot, 'harness', 'mode'), 'LOCKED\n');
  after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

  const runLockedHook = (command) =>
    runHook(
      'PreToolUse',
      JSON.stringify({ cwd: fixtureRoot, ...bash(command) }),
      path.join(fixtureRoot, 'harness', 'hooks', 'hook.mjs'),
    );

  it('laisse passer une lecture', () => {
    const result = runLockedHook('git --no-pager log --oneline -1 2>/dev/null | head -1');
    assert.equal(result.status, 0);
  });

  it('autorise une commande de lecture sans confirmation', () => {
    const result = runLockedHook('ls src');
    assert.equal(result.output.hookSpecificOutput.permissionDecision, 'allow');
  });

  it('demande confirmation pour une écriture', () => {
    const result = runLockedHook('mkdir -p src/features/trip');
    assert.equal(result.status, 0);
    assert.equal(result.output.hookSpecificOutput.permissionDecision, 'ask');
  });
});

describe('hook PreSkillShellCommand', () => {
  it('bloque une commande interdite lancée par un skill', () => {
    assert.equal(runHook('PreSkillShellCommand', { command: 'git push --force' }).status, BLOCKED);
  });

  it('bloque une écriture qui demanderait une confirmation impossible ici', () => {
    assert.equal(runHook('PreSkillShellCommand', { command: 'mkdir x' }).status, BLOCKED);
  });

  it('bloque PowerShell', () => {
    assert.equal(
      runHook('PreSkillShellCommand', { tool_name: 'PowerShell', command: 'ls' }).status,
      BLOCKED,
    );
  });
});

describe('hook PermissionRequest', () => {
  it('refuse une demande qui viole un invariant', () => {
    const result = runHook('PermissionRequest', bash('git push --force'));
    assert.equal(result.output.hookSpecificOutput.decision.behavior, 'deny');
  });

  it('n’accorde jamais une permission lui-même', () => {
    const result = runHook('PermissionRequest', bash('mkdir x'));
    assert.equal(result.status, 0);
    assert.equal(result.output, null);
  });
});

describe('hook ConfigChange', () => {
  for (const source of ['project_settings', 'local_settings', 'skills']) {
    it(`bloque un changement de ${source} en cours de session`, () => {
      assert.equal(runHook('ConfigChange', { source }).status, BLOCKED);
    });
  }

  it('laisse passer un changement des réglages utilisateur', () => {
    assert.equal(runHook('ConfigChange', { source: 'user_settings' }).status, 0);
  });
});

describe('hook SessionStart', () => {
  it('annonce le mode et les invariants', () => {
    const result = runHook('SessionStart', {});
    const context = result.output.hookSpecificOutput.additionalContext;
    assert.match(context, /Mode (LOCKED|DEV)/);
    assert.match(context, /harness:unlock est réservé à l’humain/);
  });
});

describe('hook : verrouillage par npm run harness:lock', () => {
  // The hook derives the repository from its own location: a copy runs against a throwaway repository.
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-hook-'));
  fs.cpSync(path.join(REPO_ROOT, 'harness'), path.join(fixtureRoot, 'harness'), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(fixtureRoot, 'package.json'),
    JSON.stringify({ scripts: { 'harness:lock': 'x' } }),
  );
  fs.writeFileSync(path.join(fixtureRoot, 'harness', 'mode'), 'DEV forged signature\n');
  after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

  it('écrit LOCKED dans le fichier de mode', () => {
    const hookCopy = path.join(fixtureRoot, 'harness', 'hooks', 'hook.mjs');
    const result = runHook(
      'PreToolUse',
      JSON.stringify({ cwd: fixtureRoot, ...bash('npm run harness:lock') }),
      hookCopy,
    );
    assert.equal(result.status, 0);
    assert.equal(fs.readFileSync(path.join(fixtureRoot, 'harness', 'mode'), 'utf8'), 'LOCKED\n');
  });
});

describe('hook PostToolUse : tests du domaine après une modification', () => {
  // Real path: the hook resolves its own location through the macOS /var -> /private/var link.
  const fixtureRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'harness-post-')));
  fs.cpSync(path.join(REPO_ROOT, 'harness'), path.join(fixtureRoot, 'harness'), {
    recursive: true,
  });
  const hookCopy = path.join(fixtureRoot, 'harness', 'hooks', 'hook.mjs');
  const writeScripts = (scripts) => {
    fs.writeFileSync(path.join(fixtureRoot, 'package.json'), JSON.stringify({ scripts }));
  };
  const edit = (relativePath, toolName = 'Edit') =>
    JSON.stringify({
      cwd: fixtureRoot,
      tool_name: toolName,
      tool_input: { file_path: path.join(fixtureRoot, relativePath) },
    });
  after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

  it('ignore un fichier hors du domaine', () => {
    writeScripts({ 'test:domain': 'node -e "process.exit(1)"' });
    const result = runHook('PostToolUse', edit('src/features/home/Home.tsx'), hookCopy);
    assert.equal(result.status, 0);
    assert.equal(result.output, null);
  });

  it('ignore un outil qui ne modifie rien', () => {
    writeScripts({ 'test:domain': 'node -e "process.exit(1)"' });
    const result = runHook('PostToolUse', edit('src/services/domain/trip/x.ts', 'Read'), hookCopy);
    assert.equal(result.output, null);
  });

  it('se tait quand les tests du domaine passent', () => {
    writeScripts({ 'test:domain': 'node -e "process.exit(0)"' });
    const result = runHook('PostToolUse', edit('src/services/domain/trip/x.ts'), hookCopy);
    assert.equal(result.status, 0);
    assert.equal(result.output, null);
  });

  it('se tait tant que le script test:domain n’existe pas', () => {
    writeScripts({});
    const result = runHook('PostToolUse', edit('packages/domain/src/x.ts', 'Write'), hookCopy);
    assert.equal(result.output, null);
  });

  it('renvoie l’échec à l’agent, avec la sortie des tests', () => {
    writeScripts({ 'test:domain': 'node -e "console.log(\'splitTripCost KO\');process.exit(1)"' });
    const result = runHook('PostToolUse', edit('tests/services/domain/trip/x.test.ts'), hookCopy);
    assert.equal(result.status, 0);
    assert.equal(result.output.decision, 'block');
    assert.match(result.output.reason, /tests\/services\/domain\/trip\/x\.test\.ts/);
    assert.match(result.output.reason, /splitTripCost KO/);
  });
});
