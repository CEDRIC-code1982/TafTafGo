/**
 * Shared helpers of the harness tests.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const SCRIPTS = [
  'typecheck',
  'lint',
  'format',
  'format:check',
  'check:arch',
  'test',
  'test:coverage',
  'verify',
  'harness:test',
  'harness:check',
  'harness:status',
  'harness:lock',
  'harness:unlock',
  'harness:relock',
];

const DEFAULT_GIT = {
  currentBranch: () => 'feat/demo',
  upstream: () => 'origin/feat/demo',
  isBranch: (name) => ['feat/demo', 'develop', 'main'].includes(name),
};

/** Builds a policy context with a fake git whose current branch is `feat/demo`. */
export const createContext = (mode, { git = {}, ...rest } = {}) => ({
  repoRoot: REPO_ROOT,
  cwd: REPO_ROOT,
  mode,
  scripts: SCRIPTS,
  ...rest,
  git: { ...DEFAULT_GIT, ...git },
});

/** Secret-looking strings built by concatenation, so no file holds one literally. */
export const FAKE_SECRETS = {
  supabaseSecret: 'sb_' + 'secret_' + 'A1b2C3d4E5f6G7h8I9j0K1l2',
  gitlabToken: 'glp' + 'at-' + 'abcdefghijklmnopqrstuvwx',
  githubToken: 'gh' + 'p_' + 'a'.repeat(36),
  githubFineGrained: 'github' + '_pat_' + 'b'.repeat(40),
  expoToken: 'EXPO' + '_TOKEN=' + 'c'.repeat(24),
  serviceRoleKey: 'SUPABASE_SERVICE' + '_ROLE_KEY=' + 'd'.repeat(24),
  privateKey: '-----BEGIN ' + 'PRIVATE KEY-----',
  postgresUrl: 'postgres' + '://user:pa55word@' + 'db.example.supabase.co:5432/postgres',
  serviceRoleJwt:
    'eyJ' +
    'hbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
    'eyJyb2xlIjoic2VydmljZV9yb2xlIn0' +
    '.c2lnbmF0dXJl',
};
