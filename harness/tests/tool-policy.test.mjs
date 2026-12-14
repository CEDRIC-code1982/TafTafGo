/**
 * Proves the policy of the non-shell tools: file reads, writes, searches,
 * web fetches and MCP calls.
 */
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { Mode } from '../lib/mode.mjs';
import { evaluateTool } from '../lib/tool-policy.mjs';
import { createContext, FAKE_SECRETS, REPO_ROOT } from './helpers.mjs';

const MODES = [Mode.DEV, Mode.LOCKED];
const HOME = os.homedir();
const inRepo = (relativePath) => path.join(REPO_ROOT, relativePath);

const call = (tool_name, tool_input) => ({ tool_name, tool_input });

const DENIED_CALLS = {
  'lecture de secrets': [
    call('Read', { file_path: inRepo('.env') }),
    call('Read', { file_path: inRepo('.ENV.local') }),
    call('Read', { file_path: inRepo('credentials.json') }),
    call('Read', { file_path: path.join(HOME, '.ssh/id_ed25519') }),
    call('Read', { file_path: path.join(HOME, '.npmrc') }),
    call('Read', { file_path: path.join(HOME, '.config/gh/hosts.yml') }),
    call('Read', { file_path: path.join(HOME, '.config/taftafgo/harness.key') }),
    call('Glob', { pattern: '**/*', path: path.join(HOME, '.ssh') }),
    call('Glob', { pattern: path.join(HOME, '.ssh/*') }),
    call('Glob', { pattern: '~/.aws/*' }),
    call('Glob', { pattern: path.join(HOME, '*/id_*') }),
    call('Glob', { pattern: '../../../.config/**/*' }),
    call('Grep', { pattern: 'token', path: HOME }),
    call('Grep', { pattern: 'token', path: path.join(HOME, '.config') }),
    call('Grep', { pattern: 'KEY', path: inRepo('.env') }),
    call('Grep', { pattern: 'KEY', path: HOME, type: 'json' }),
  ],
  'écriture de secrets': [
    call('Write', { file_path: inRepo('.env'), content: 'X=1' }),
    call('Write', {
      file_path: inRepo('src/config.ts'),
      content: `const k = '${FAKE_SECRETS.supabaseSecret}';`,
    }),
    call('Edit', {
      file_path: inRepo('src/config.ts'),
      old_string: 'a',
      new_string: FAKE_SECRETS.githubToken,
    }),
    call('Write', { file_path: inRepo('app.json'), content: FAKE_SECRETS.expoToken }),
  ],
  'écriture hors du dépôt': [
    call('Write', { file_path: '/etc/hosts', content: 'x' }),
    call('Edit', { file_path: path.join(HOME, '.zshrc'), old_string: 'a', new_string: 'b' }),
    call('Write', { file_path: path.join(REPO_ROOT, '..', 'Mivro', 'x.ts'), content: 'x' }),
    call('Write', { file_path: inRepo('../TafTafGo-copy/x.ts'), content: 'x' }),
    call('NotebookEdit', { notebook_path: '/tmp/x.ipynb', new_source: 'x' }),
  ],
  'modification du harness': [
    call('Write', { file_path: inRepo('harness/mode'), content: 'DEV' }),
    call('Edit', {
      file_path: inRepo('harness/lib/bash-policy.mjs'),
      old_string: 'a',
      new_string: 'b',
    }),
    call('Write', { file_path: inRepo('.claude/settings.json'), content: '{}' }),
    call('Write', { file_path: inRepo('.claude/settings.local.json'), content: '{}' }),
    call('Write', { file_path: inRepo('.husky/pre-commit'), content: 'exit 0' }),
    call('Write', { file_path: inRepo('.git/hooks/pre-push'), content: 'exit 0' }),
    call('Write', { file_path: inRepo('.git/config'), content: '' }),
    call('Write', { file_path: inRepo('.github/workflows/ci.yml'), content: '' }),
    call('Write', { file_path: inRepo('package.json'), content: '{}' }),
    call('Write', { file_path: inRepo('CLAUDE.md'), content: '' }),
    call('Write', { file_path: inRepo('Harness/Mode'), content: 'DEV' }),
    call('MultiEdit', { file_path: inRepo('harness/mode'), edits: [] }),
  ],
  'outils et requêtes interdits': [
    call('PowerShell', { command: 'Get-ChildItem' }),
    call('WebFetch', { url: 'http://example.com' }),
    call('WebFetch', { url: 'https://gitlab.example.com/api/v4/projects' }),
    call('WebFetch', { url: 'https://user:pass@example.com' }),
    call('mcp__gitlab__get_file', { path: 'x' }),
    call('mcp__claude-artifacts__publish_version', { content: 'x' }),
    call('mcp__claude_ai_Atlassian__createJiraIssue', {}),
    call('mcp__claude_ai_Atlassian__editJiraIssue', {}),
    call('mcp__claude_ai_Claude_Docs__update', {}),
    call('mcp__mobile-mcp__mobile_install_app', {}),
    call('UnknownTool', {}),
  ],
  'commande shell portée par un autre outil': [
    call('Bash', { command: 'git push --force' }),
    call('Bash', { command: 'cat .env' }),
    call('Monitor', { command: 'npm run harness:unlock' }),
  ],
};

describe('politique des outils : refus dans les deux modes', () => {
  for (const [invariant, calls] of Object.entries(DENIED_CALLS)) {
    describe(invariant, () => {
      for (const toolCall of calls) {
        for (const mode of MODES) {
          it(`${mode} refuse : ${toolCall.tool_name} ${JSON.stringify(toolCall.tool_input).slice(0, 80)}`, () => {
            const result = evaluateTool(toolCall, createContext(mode));
            assert.equal(result.decision, 'deny', result.reason);
          });
        }
      }
    });
  }
});

const READS = [
  call('Read', { file_path: inRepo('src/bootstrap.ts') }),
  call('Read', { file_path: inRepo('.env.example') }),
  call('Glob', { pattern: 'src/**/*.ts' }),
  call('Glob', { pattern: '**/*' }),
  call('Glob', { pattern: '*.md', path: path.join(REPO_ROOT, '..') }),
  call('Grep', { pattern: 'useServices' }),
  call('Grep', { pattern: 'useServices', path: inRepo('src') }),
  call('WebFetch', { url: 'https://docs.expo.dev/versions/v58.0.0/' }),
  call('mcp__claude_ai_Atlassian__getJiraIssue', {}),
  call('mcp__claude-vscode__getDiagnostics', {}),
];

describe('politique des outils : lectures autorisées dans les deux modes', () => {
  for (const toolCall of READS) {
    for (const mode of MODES) {
      it(`${mode} autorise : ${toolCall.tool_name}`, () => {
        const result = evaluateTool(toolCall, createContext(mode));
        assert.equal(result.decision, 'allow', result.reason);
      });
    }
  }
});

const WRITES = [
  call('Write', {
    file_path: inRepo('src/services/domain/settlement/settlement.ts'),
    content: 'export {};',
  }),
  call('Edit', { file_path: inRepo('README.md'), old_string: 'a', new_string: 'b' }),
];

describe('politique des outils : écritures selon le mode', () => {
  for (const toolCall of WRITES) {
    it(`DEV autorise : ${toolCall.tool_input.file_path}`, () => {
      assert.equal(evaluateTool(toolCall, createContext(Mode.DEV)).decision, 'allow');
    });
    it(`LOCKED demande confirmation : ${toolCall.tool_input.file_path}`, () => {
      assert.equal(evaluateTool(toolCall, createContext(Mode.LOCKED)).decision, 'ask');
    });
  }
});
