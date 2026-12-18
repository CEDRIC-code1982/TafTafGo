/**
 * Runs the git hooks of the harness (pre-commit, pre-push) in throwaway
 * repositories, isolated from the user's git configuration.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { FAKE_SECRETS, REPO_ROOT } from './helpers.mjs';

const PRE_COMMIT = path.join(REPO_ROOT, 'harness', 'scripts', 'pre-commit.mjs');
const PRE_PUSH = path.join(REPO_ROOT, 'harness', 'scripts', 'pre-push.mjs');
const ZERO_SHA = '0'.repeat(40);

/** Environment without the agent markers nor any global or system git configuration. */
const createEnv = (extra = {}) => {
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_CHILD_SESSION;

  return { ...env, ...extra };
};

const roots = [];
after(() => {
  for (const root of roots) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

/** Creates a repository whose index holds a LOCKED mode file and an empty lock. */
const createRepository = () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'harness-git-')));
  roots.push(root);
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, env: createEnv() }).toString('utf8').trim();
  git('init', '--quiet', '--initial-branch=develop');
  const write = (relativePath, content) => {
    fs.mkdirSync(path.dirname(path.join(root, relativePath)), { recursive: true });
    fs.writeFileSync(path.join(root, relativePath), content);
  };
  write('harness/mode', 'LOCKED\n');
  write('harness/harness.lock', '\n');
  write('README.md', '# test\n');
  git('add', '.');
  git('commit', '--quiet', '-m', 'chore: init');

  return { root, git, write };
};

const runPreCommit = (root) =>
  spawnSync(process.execPath, [PRE_COMMIT], { cwd: root, env: createEnv(), encoding: 'utf8' });

describe('hook git pre-commit', () => {
  it('accepte un commit propre', () => {
    const repository = createRepository();
    repository.write('src/a.ts', 'export const a = 1;\n');
    repository.git('add', 'src/a.ts');
    assert.equal(runPreCommit(repository.root).status, 0);
  });

  it('refuse un fichier de mode DEV indexé', () => {
    const repository = createRepository();
    repository.write('harness/mode', `DEV 2026-12-12T00:00:00.000Z ${'a'.repeat(64)}\n`);
    repository.git('add', 'harness/mode');
    assert.notEqual(runPreCommit(repository.root).status, 0);
  });

  for (const secretFile of ['.env', 'apps/.env.local', 'credentials.json', 'release.keystore']) {
    it(`refuse un fichier de secrets indexé : ${secretFile}`, () => {
      const repository = createRepository();
      repository.write(secretFile, 'x\n');
      repository.git('add', '-f', secretFile);
      assert.notEqual(runPreCommit(repository.root).status, 0);
    });
  }

  for (const [name, value] of Object.entries(FAKE_SECRETS)) {
    it(`refuse un secret dans le contenu : ${name}`, () => {
      const repository = createRepository();
      repository.write('src/config.ts', `export const value = '${value}';\n`);
      repository.git('add', 'src/config.ts');
      const result = runPreCommit(repository.root);
      assert.notEqual(result.status, 0);
      assert.doesNotMatch(
        result.stderr,
        new RegExp(value.slice(-12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      );
    });
  }

  it('refuse un fichier du harness modifié sans nouveau verrou', () => {
    const repository = createRepository();
    repository.write('harness/lib/x.mjs', 'export {};\n');
    repository.git('add', 'harness/lib/x.mjs');
    assert.notEqual(runPreCommit(repository.root).status, 0);
  });
});

const runPrePush = (
  root,
  lines,
  { url = 'https://github.com/CEDRIC-code1982/TafTafGo.git', agent = true } = {},
) =>
  spawnSync(process.execPath, [PRE_PUSH, 'origin', url], {
    cwd: root,
    env: createEnv(agent ? { CLAUDECODE: '1' } : {}),
    input: `${lines.join('\n')}\n`,
    encoding: 'utf8',
  });

describe('hook git pre-push', () => {
  const repository = createRepository();
  const base = repository.git('rev-parse', 'HEAD');
  repository.write('src/a.ts', 'export const a = 1;\n');
  repository.git('add', '.');
  repository.git('commit', '--quiet', '-m', 'feat: a');
  const ahead = repository.git('rev-parse', 'HEAD');
  repository.git('switch', '--quiet', '-c', 'other', base);
  repository.write('src/b.ts', 'export const b = 1;\n');
  repository.git('add', '.');
  repository.git('commit', '--quiet', '-m', 'feat: b');
  const diverged = repository.git('rev-parse', 'HEAD');

  it('accepte une nouvelle branche de travail', () => {
    const result = runPrePush(repository.root, [
      `refs/heads/feat/a ${ahead} refs/heads/feat/a ${ZERO_SHA}`,
    ]);
    assert.equal(result.status, 0, result.stderr);
  });

  it('accepte un push en avance rapide', () => {
    const result = runPrePush(repository.root, [
      `refs/heads/feat/a ${ahead} refs/heads/feat/a ${base}`,
    ]);
    assert.equal(result.status, 0, result.stderr);
  });

  const refused = {
    'push sur main': [`refs/heads/feat/a ${ahead} refs/heads/main ${ZERO_SHA}`],
    'push sur develop': [`refs/heads/feat/a ${ahead} refs/heads/develop ${base}`],
    'push sur Develop (casse)': [`refs/heads/feat/a ${ahead} refs/heads/Develop ${base}`],
    'push sur master': [`refs/heads/feat/a ${ahead} refs/heads/master ${ZERO_SHA}`],
    'suppression distante': [`(delete) ${ZERO_SHA} refs/heads/feat/a ${ahead}`],
    'réécriture d’historique': [`refs/heads/other ${diverged} refs/heads/feat/a ${ahead}`],
    'commit distant inconnu': [`refs/heads/feat/a ${ahead} refs/heads/feat/a ${'f'.repeat(40)}`],
    'tag depuis une session d’agent': [`refs/tags/v1.0.0 ${ahead} refs/tags/v1.0.0 ${ZERO_SHA}`],
  };
  for (const [label, lines] of Object.entries(refused)) {
    it(`refuse : ${label}`, () => {
      assert.notEqual(runPrePush(repository.root, lines).status, 0);
    });
  }

  it('refuse un push vers GitLab', () => {
    const lines = [`refs/heads/feat/a ${ahead} refs/heads/feat/a ${ZERO_SHA}`];
    assert.notEqual(
      runPrePush(repository.root, lines, { url: 'git@gitlab.example.com:group/x.git' }).status,
      0,
    );
  });

  it('laisse l’humain pousser un tag', () => {
    const lines = [`refs/tags/v1.0.0 ${ahead} refs/tags/v1.0.0 ${ZERO_SHA}`];
    assert.equal(runPrePush(repository.root, lines, { agent: false }).status, 0);
  });
});
